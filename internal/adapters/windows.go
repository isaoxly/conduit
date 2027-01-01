package adapters

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"mcp-rack/internal/registry"
)

type ClientID string

const (
	ClientClaudeDesktop ClientID = "claude-desktop"
	ClientCursor        ClientID = "cursor"
	ClientWindsurf      ClientID = "windsurf"
	ClientVSCode        ClientID = "vscode"
	ClientAntigravity   ClientID = "antigravity"
)

type ClientInfo struct {
	ID           ClientID `json:"id"`
	DisplayName  string   `json:"displayName"`
	ConfigPath   string   `json:"configPath"`
	RootKey      string   `json:"rootKey"`
	Detected     bool     `json:"detected"`
	IsMSIX       bool     `json:"isMsix"`
	NeedsAbsPath bool     `json:"needsAbsPath"`
}

type DiffPreview struct {
	ClientID   ClientID `json:"clientId"`
	ConfigPath string   `json:"configPath"`
	BeforeJSON string   `json:"beforeJson"`
	AfterJSON  string   `json:"afterJson"`
}

type ClientEntry struct {
	Type    string            `json:"type,omitempty"`
	Command string            `json:"command,omitempty"`
	Args    []string          `json:"args,omitempty"`
	URL     string            `json:"url,omitempty"`
	Env     map[string]string `json:"env,omitempty"`
}

type ImportSummary struct {
	ImportedCount int               `json:"importedCount"`
	MergedCount   int               `json:"mergedCount"`
	ClientsRead   []string          `json:"clientsRead"`
	Registry      registry.Registry `json:"registry"`
}

type importedClientEntry struct {
	Type      string            `json:"type,omitempty"`
	Command   string            `json:"command,omitempty"`
	Args      []string          `json:"args,omitempty"`
	URL       string            `json:"url,omitempty"`
	ServerURL string            `json:"serverUrl,omitempty"`
	Env       map[string]string `json:"env,omitempty"`
}

func DetectWindowsClients() ([]ClientInfo, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, fmt.Errorf("resolving home dir: %w", err)
	}
	appData := os.Getenv("APPDATA")
	localAppData := os.Getenv("LOCALAPPDATA")

	claudePath, isMSIX := resolveClaudeDesktopPath(appData, localAppData)

	clients := []ClientInfo{
		{
			ID:           ClientClaudeDesktop,
			DisplayName:  "Claude Desktop",
			ConfigPath:   claudePath,
			RootKey:      "mcpServers",
			Detected:     fileOrDirExists(claudePath),
			IsMSIX:       isMSIX,
			NeedsAbsPath: isMSIX,
		},
		{
			ID:          ClientCursor,
			DisplayName: "Cursor",
			ConfigPath:  filepath.Join(home, ".cursor", "mcp.json"),
			RootKey:     "mcpServers",
			Detected:    fileOrDirExists(filepath.Join(home, ".cursor")),
		},
		{
			ID:          ClientWindsurf,
			DisplayName: "Windsurf",
			ConfigPath:  filepath.Join(home, ".codeium", "windsurf", "mcp_config.json"),
			RootKey:     "mcpServers",
			Detected:    fileOrDirExists(filepath.Join(home, ".codeium", "windsurf")),
		},
		{
			ID:          ClientVSCode,
			DisplayName: "VS Code",
			ConfigPath:  filepath.Join(appData, "Code", "User", "mcp.json"),
			RootKey:     "servers",
			Detected:    fileOrDirExists(filepath.Join(appData, "Code", "User")),
		},
		{
			ID:          ClientAntigravity,
			DisplayName: "Antigravity",
			ConfigPath:  filepath.Join(home, ".gemini", "antigravity", "mcp_config.json"),
			RootKey:     "mcpServers",
			Detected:    fileOrDirExists(filepath.Join(home, ".gemini", "antigravity")),
		},
	}

	return clients, nil
}

func BuildSyncPreview(client ClientInfo, servers []registry.MCPServer) (DiffPreview, error) {
	beforeRaw, err := os.ReadFile(client.ConfigPath)
	if err != nil && !os.IsNotExist(err) {
		return DiffPreview{}, fmt.Errorf("reading %s: %w", client.ConfigPath, err)
	}

	rootDoc := map[string]json.RawMessage{}
	if len(beforeRaw) > 0 {
		if err := json.Unmarshal(beforeRaw, &rootDoc); err != nil {
			return DiffPreview{}, fmt.Errorf("invalid json in %s: %w", client.ConfigPath, err)
		}
	}

	mapped := map[string]ClientEntry{}
	sorted := append([]registry.MCPServer(nil), servers...)
	sort.Slice(sorted, func(i, j int) bool { return sorted[i].ID < sorted[j].ID })

	for _, srv := range sorted {
		if !containsClient(srv.EnabledIn, string(client.ID)) {
			continue
		}
		entry := ClientEntry{
			Args: srv.Args,
			URL:  srv.URL,
			Env:  srv.Env,
		}
		if srv.Transport == registry.TransportHTTP {
			entry.Type = "http"
		} else {
			cmd := srv.Command
			if client.NeedsAbsPath {
				if resolved, lookErr := registry.ResolveWindowsCommand(cmd); lookErr == nil {
					cmd = resolved
				}
			}
			entry.Command = cmd
			if client.ID == ClientVSCode {
				entry.Type = "stdio"
			}
		}
		mapped[srv.ID] = entry
	}

	encodedServers, err := json.Marshal(mapped)
	if err != nil {
		return DiffPreview{}, fmt.Errorf("encoding client servers: %w", err)
	}
	rootDoc[client.RootKey] = encodedServers

	afterBytes, err := json.MarshalIndent(rootDoc, "", "  ")
	if err != nil {
		return DiffPreview{}, fmt.Errorf("formatting updated config: %w", err)
	}

	return DiffPreview{
		ClientID:   client.ID,
		ConfigPath: client.ConfigPath,
		BeforeJSON: string(beforeRaw),
		AfterJSON:  string(afterBytes),
	}, nil
}

func ApplySync(preview DiffPreview) error {
	return registry.AtomicWriteWithBackup(preview.ConfigPath, []byte(preview.AfterJSON))
}

// ImportFromClients reads detected client config files and merges their MCP
// server definitions into the central registry without overwriting existing entries.
func ImportFromClients(clients []ClientInfo, current registry.Registry) (ImportSummary, error) {
	if current.Version == 0 {
		current.Version = 1
	}
	if current.Servers == nil {
		current.Servers = []registry.MCPServer{}
	}

	summary := ImportSummary{
		ClientsRead: []string{},
	}

	byID := make(map[string]int, len(current.Servers))
	for i, srv := range current.Servers {
		byID[srv.ID] = i
	}

	for _, client := range clients {
		if !client.Detected {
			continue
		}
		raw, err := os.ReadFile(client.ConfigPath)
		if err != nil || len(strings.TrimSpace(string(raw))) == 0 {
			continue
		}

		var rootDoc map[string]json.RawMessage
		if err := json.Unmarshal(raw, &rootDoc); err != nil {
			continue
		}
		rawServers, ok := rootDoc[client.RootKey]
		if !ok || len(strings.TrimSpace(string(rawServers))) == 0 {
			continue
		}

		var entries map[string]importedClientEntry
		if err := json.Unmarshal(rawServers, &entries); err != nil {
			continue
		}

		summary.ClientsRead = append(summary.ClientsRead, client.DisplayName)

		keys := make([]string, 0, len(entries))
		for k := range entries {
			keys = append(keys, k)
		}
		sort.Strings(keys)

		for _, rawKey := range keys {
			entry := entries[rawKey]
			id := sanitizeServerID(rawKey)
			url := strings.TrimSpace(entry.URL)
			if url == "" {
				url = strings.TrimSpace(entry.ServerURL)
			}

			var transport registry.TransportType
			entryType := strings.ToLower(strings.TrimSpace(entry.Type))
			if url != "" || entryType == "http" || entryType == "sse" || entryType == "streamable-http" {
				if url == "" {
					continue
				}
				transport = registry.TransportHTTP
			} else if strings.TrimSpace(entry.Command) != "" {
				transport = registry.TransportStdio
			} else {
				continue
			}

			if idx, exists := byID[id]; exists {
				if !containsClient(current.Servers[idx].EnabledIn, string(client.ID)) {
					current.Servers[idx].EnabledIn = append(current.Servers[idx].EnabledIn, string(client.ID))
					summary.MergedCount++
				}
				continue
			}

			args := entry.Args
			if args == nil {
				args = []string{}
			}
			env := entry.Env
			if env == nil {
				env = map[string]string{}
			}

			current.Servers = append(current.Servers, registry.MCPServer{
				ID:        id,
				Name:      rawKey,
				Transport: transport,
				Command:   strings.TrimSpace(entry.Command),
				Args:      args,
				URL:       url,
				Env:       env,
				EnabledIn: []string{string(client.ID)},
			})
			byID[id] = len(current.Servers) - 1
			summary.ImportedCount++
		}
	}

	summary.Registry = current
	return summary, nil
}

func sanitizeServerID(raw string) string {
	var b strings.Builder
	b.Grow(len(raw))
	for _, r := range raw {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '.' || r == '_' || r == '-' {
			b.WriteRune(r)
		} else {
			b.WriteByte('-')
		}
	}
	cleaned := strings.Trim(b.String(), "-")
	if len(cleaned) < 2 {
		return "mcp-" + cleaned
	}
	return cleaned
}

func resolveClaudeDesktopPath(appData, localAppData string) (string, bool) {
	pattern := filepath.Join(localAppData, "Packages", "Claude_*", "LocalCache", "Roaming", "Claude", "claude_desktop_config.json")
	if matches, err := filepath.Glob(pattern); err == nil && len(matches) > 0 {
		return matches[0], true
	}
	return filepath.Join(appData, "Claude", "claude_desktop_config.json"), false
}

func fileOrDirExists(path string) bool {
	if path == "" {
		return false
	}
	_, err := os.Stat(path)
	return err == nil
}

func containsClient(list []string, target string) bool {
	for _, item := range list {
		if item == target {
			return true
		}
	}
	return false
}
