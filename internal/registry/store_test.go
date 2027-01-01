package registry

import (
	"path/filepath"
	"testing"
)

func TestStoreSaveLoadAndBackup(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "registry.json")
	store := NewStore(path)

	reg, err := store.Load()
	if err != nil {
		t.Fatalf("expected empty registry load to succeed: %v", err)
	}
	if len(reg.Servers) != 0 {
		t.Fatalf("expected 0 servers, got %d", len(reg.Servers))
	}

	reg.Servers = append(reg.Servers, MCPServer{
		ID:        "playwright",
		Name:      "Playwright",
		Transport: TransportStdio,
		Command:   "npx",
		Args:      []string{"-y", "@playwright/mcp@latest"},
		EnabledIn: []string{"cursor", "antigravity"},
	})
	if err := store.Save(reg); err != nil {
		t.Fatalf("first save failed: %v", err)
	}

	reg.Servers[0].Name = "Playwright Updated"
	if err := store.Save(reg); err != nil {
		t.Fatalf("second save failed: %v", err)
	}

	loaded, err := store.Load()
	if err != nil {
		t.Fatalf("reload failed: %v", err)
	}
	if len(loaded.Servers) != 1 || loaded.Servers[0].Name != "Playwright Updated" {
		t.Fatalf("unexpected loaded server: %+v", loaded.Servers)
	}

	backups, err := filepath.Glob(path + ".*.bak")
	if err != nil || len(backups) == 0 {
		t.Fatalf("expected at least one .bak file after overwrite, got %v (err=%v)", backups, err)
	}
}
