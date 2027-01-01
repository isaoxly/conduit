package health

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"time"

	"mcp-rack/internal/registry"
)

type ProbeResult struct {
	ServerID        string   `json:"serverId"`
	Healthy         bool     `json:"healthy"`
	LatencyMs       int64    `json:"latencyMs"`
	ToolCount       int      `json:"toolCount"`
	ToolNames       []string `json:"toolNames"`
	ResolvedCommand string   `json:"resolvedCommand,omitempty"`
	ErrorMessage    string   `json:"errorMessage,omitempty"`
}

type rpcRequest struct {
	JSONRPC string      `json:"jsonrpc"`
	ID      int         `json:"id,omitempty"`
	Method  string      `json:"method"`
	Params  interface{} `json:"params,omitempty"`
}

type rpcToolsResponse struct {
	ID     int `json:"id"`
	Result struct {
		Tools []struct {
			Name string `json:"name"`
		} `json:"tools"`
	} `json:"result"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error"`
}

func ProbeServer(parentCtx context.Context, srv registry.MCPServer, timeout time.Duration) ProbeResult {
	start := time.Now()
	ctx, cancel := context.WithTimeout(parentCtx, timeout)
	defer cancel()

	if srv.Transport == registry.TransportHTTP {
		return probeHTTP(ctx, srv, start)
	}
	return probeStdio(ctx, srv, start)
}

func probeHTTP(ctx context.Context, srv registry.MCPServer, start time.Time) ProbeResult {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, srv.URL, nil)
	if err != nil {
		return ProbeResult{ServerID: srv.ID, LatencyMs: time.Since(start).Milliseconds(), ToolNames: []string{}, ErrorMessage: err.Error()}
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return ProbeResult{ServerID: srv.ID, LatencyMs: time.Since(start).Milliseconds(), ToolNames: []string{}, ErrorMessage: err.Error()}
	}
	defer resp.Body.Close()

	healthy := resp.StatusCode >= 200 && resp.StatusCode < 500
	errMsg := ""
	if !healthy {
		errMsg = fmt.Sprintf("HTTP status %d", resp.StatusCode)
	}
	return ProbeResult{
		ServerID:     srv.ID,
		Healthy:      healthy,
		LatencyMs:    time.Since(start).Milliseconds(),
		ToolNames:    []string{},
		ErrorMessage: errMsg,
	}
}

func probeStdio(ctx context.Context, srv registry.MCPServer, start time.Time) ProbeResult {
	resolvedCmd, err := registry.ResolveWindowsCommand(srv.Command)
	if err != nil {
		return ProbeResult{
			ServerID:     srv.ID,
			LatencyMs:    time.Since(start).Milliseconds(),
			ToolNames:    []string{},
			ErrorMessage: err.Error(),
		}
	}

	cmd := exec.CommandContext(ctx, resolvedCmd, srv.Args...)
	configurePlatformCmd(cmd)
	cmd.Env = os.Environ()
	for k, v := range srv.Env {
		cmd.Env = append(cmd.Env, fmt.Sprintf("%s=%s", k, v))
	}

	stdin, err := cmd.StdinPipe()
	if err != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: err.Error()}
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: err.Error()}
	}
	stderr, err := cmd.StderrPipe()
	if err != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: err.Error()}
	}

	if err := cmd.Start(); err != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: err.Error()}
	}
	defer func() {
		_ = stdin.Close()
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
		_ = cmd.Wait()
	}()

	initReq := rpcRequest{
		JSONRPC: "2.0",
		ID:      1,
		Method:  "initialize",
		Params: map[string]interface{}{
			"protocolVersion": "2025-11-25",
			"capabilities":    map[string]interface{}{},
			"clientInfo":      map[string]string{"name": "mcp-rack", "version": "0.1.0"},
		},
	}
	if err := sendLine(stdin, initReq); err != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: err.Error()}
	}

	reader := bufio.NewScanner(stdout)
	reader.Buffer(make([]byte, 0, 64*1024), 2*1024*1024)

	if _, err := readJSONLine(reader, 1); err != nil {
		errOut, _ := io.ReadAll(io.LimitReader(stderr, 2048))
		return ProbeResult{
			ServerID:        srv.ID,
			ResolvedCommand: resolvedCmd,
			LatencyMs:       time.Since(start).Milliseconds(),
			ToolNames:       []string{},
			ErrorMessage:    fmt.Sprintf("initialize failed: %v %s", err, strings.TrimSpace(string(errOut))),
		}
	}

	_ = sendLine(stdin, rpcRequest{JSONRPC: "2.0", Method: "notifications/initialized"})
	if err := sendLine(stdin, rpcRequest{JSONRPC: "2.0", ID: 2, Method: "tools/list"}); err != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: err.Error()}
	}

	rawTools, err := readJSONLine(reader, 2)
	if err != nil {
		return ProbeResult{
			ServerID:        srv.ID,
			ResolvedCommand: resolvedCmd,
			LatencyMs:       time.Since(start).Milliseconds(),
			ToolNames:       []string{},
			ErrorMessage:    fmt.Sprintf("tools/list failed: %v", err),
		}
	}

	var parsed rpcToolsResponse
	if err := json.Unmarshal(rawTools, &parsed); err != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: err.Error()}
	}
	if parsed.Error != nil {
		return ProbeResult{ServerID: srv.ID, ResolvedCommand: resolvedCmd, ToolNames: []string{}, ErrorMessage: parsed.Error.Message}
	}

	names := make([]string, 0, len(parsed.Result.Tools))
	for _, t := range parsed.Result.Tools {
		names = append(names, t.Name)
	}

	return ProbeResult{
		ServerID:        srv.ID,
		Healthy:         true,
		LatencyMs:       time.Since(start).Milliseconds(),
		ToolCount:       len(names),
		ToolNames:       names,
		ResolvedCommand: resolvedCmd,
	}
}

func sendLine(w io.Writer, payload rpcRequest) error {
	b, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	_, err = fmt.Fprintf(w, "%s\n", b)
	return err
}

func readJSONLine(scanner *bufio.Scanner, expectedID int) ([]byte, error) {
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if !strings.HasPrefix(line, "{") {
			continue
		}
		var envelope struct {
			ID int `json:"id"`
		}
		if err := json.Unmarshal([]byte(line), &envelope); err == nil && envelope.ID == expectedID {
			return []byte(line), nil
		}
	}
	if err := scanner.Err(); err != nil {
		return nil, err
	}
	return nil, io.EOF
}
