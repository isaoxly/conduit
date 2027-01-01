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
