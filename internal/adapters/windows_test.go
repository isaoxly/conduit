package adapters

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"mcp-rack/internal/registry"
)

func TestBuildSyncPreviewPreservesOtherKeysAndUsesClientRootKey(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "mcp.json")
	initial := `{"inputs":[{"id":"token","type":"promptString"}],"servers":{}}`
	if err := os.WriteFile(cfgPath, []byte(initial), 0o600); err != nil {
		t.Fatalf("failed to seed config: %v", err)
	}

	client := ClientInfo{
		ID:         ClientVSCode,
		ConfigPath: cfgPath,
		RootKey:    "servers",
	}
	servers := []registry.MCPServer{
		{
			ID:        "context7",
			Name:      "Context7",
			Transport: registry.TransportStdio,
			Command:   "npx",
			Args:      []string{"-y", "@upstash/context7-mcp"},
			EnabledIn: []string{"vscode"},
		},
		{
			ID:        "disabled-one",
			Name:      "Disabled",
			Transport: registry.TransportStdio,
			Command:   "npx",
			EnabledIn: []string{"cursor"},
		},
	}

	preview, err := BuildSyncPreview(client, servers)
	if err != nil {
		t.Fatalf("BuildSyncPreview failed: %v", err)
	}

	var parsed map[string]interface{}
	if err := json.Unmarshal([]byte(preview.AfterJSON), &parsed); err != nil {
		t.Fatalf("invalid AfterJSON: %v", err)
	}
	if _, ok := parsed["inputs"]; !ok {
		t.Fatalf("expected unrelated 'inputs' key to be preserved")
	}
	srvMap, ok := parsed["servers"].(map[string]interface{})
	if !ok {
		t.Fatalf("expected 'servers' root key for VS Code")
	}
	if _, exists := srvMap["context7"]; !exists {
		t.Fatalf("expected context7 to be synced")
	}
	if _, exists := srvMap["disabled-one"]; exists {
		t.Fatalf("did not expect disabled-one in VS Code config")
	}
}

func TestImportFromClientsMergesAndPreservesExisting(t *testing.T) {
	dir := t.TempDir()
	agPath := filepath.Join(dir, "antigravity.json")
	vsPath := filepath.Join(dir, "vscode.json")

	agJSON := `{
		"mcpServers": {
			"playwright": {
				"command": "npx",
				"args": ["-y", "@playwright/mcp"],
				"env": {"DEBUG": "0"}
			},
			"remote-docs": {
				"serverUrl": "https://example.com/mcp"
			}
		}
	}`
	vsJSON := `{
		"servers": {
			"playwright": {
				"type": "stdio",
				"command": "different-cmd"
			},
			"com.figma.mcp": {
				"type": "http",
				"url": "https://mcp.figma.com/mcp"
			}
		}
	}`
	if err := os.WriteFile(agPath, []byte(agJSON), 0o600); err != nil {
		t.Fatalf("failed writing antigravity fixture: %v", err)
	}
	if err := os.WriteFile(vsPath, []byte(vsJSON), 0o600); err != nil {
		t.Fatalf("failed writing vscode fixture: %v", err)
	}

	clients := []ClientInfo{
		{ID: ClientAntigravity, DisplayName: "Antigravity", ConfigPath: agPath, RootKey: "mcpServers", Detected: true},
		{ID: ClientVSCode, DisplayName: "VS Code", ConfigPath: vsPath, RootKey: "servers", Detected: true},
		{ID: ClientCursor, DisplayName: "Cursor", ConfigPath: filepath.Join(dir, "missing.json"), RootKey: "mcpServers", Detected: false},
	}

	initial := registry.Registry{
		Version: 1,
		Servers: []registry.MCPServer{
			{
				ID:        "playwright",
				Name:      "Playwright Local",
				Transport: registry.TransportStdio,
				Command:   "node",
				Args:      []string{"custom.js"},
				Env:       map[string]string{"TOKEN": "keep-me"},
				EnabledIn: []string{"antigravity"},
			},
		},
	}

	summary, err := ImportFromClients(clients, initial)
	if err != nil {
		t.Fatalf("ImportFromClients failed: %v", err)
	}
	if summary.ImportedCount != 2 {
		t.Fatalf("expected ImportedCount=2, got %d", summary.ImportedCount)
	}
	if summary.MergedCount != 1 {
		t.Fatalf("expected MergedCount=1, got %d", summary.MergedCount)
	}
	if len(summary.ClientsRead) != 2 {
		t.Fatalf("expected 2 clients read, got %v", summary.ClientsRead)
	}

	pw := summary.Registry.Servers[0]
	if pw.Command != "node" || pw.Env["TOKEN"] != "keep-me" {
		t.Fatalf("expected existing server command and env to be preserved, got %+v", pw)
	}
	if !containsClient(pw.EnabledIn, "vscode") || !containsClient(pw.EnabledIn, "antigravity") {
		t.Fatalf("expected playwright enabledIn to include both clients, got %v", pw.EnabledIn)
	}
	if len(summary.Registry.Servers) != 3 {
		t.Fatalf("expected 3 servers total, got %d", len(summary.Registry.Servers))
	}
}
