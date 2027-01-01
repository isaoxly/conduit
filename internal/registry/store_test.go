package registry

import (
	"os"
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

func TestMigrateLegacyRegistry(t *testing.T) {
	dir := t.TempDir()
	legacyPath := filepath.Join(dir, ".mcp-rack", "registry.json")
	newPath := filepath.Join(dir, ".conduit", "registry.json")

	// Neither exists: no-op without creating files.
	if err := migrateLegacyRegistry(legacyPath, newPath); err != nil {
		t.Fatalf("expected no-op migration error=nil, got %v", err)
	}
	if _, err := os.Stat(newPath); !os.IsNotExist(err) {
		t.Fatalf("expected target file not to be created when legacy is missing")
	}

	// Legacy exists, target missing: copy legacy contents atomically.
	legacyStore := NewStore(legacyPath)
	if err := legacyStore.Save(Registry{
		Version: 1,
		Servers: []MCPServer{
			{ID: "github", Name: "GitHub", Transport: TransportStdio, Command: "npx", EnabledIn: []string{"antigravity"}},
		},
	}); err != nil {
		t.Fatalf("failed to seed legacy store: %v", err)
	}

	if err := migrateLegacyRegistry(legacyPath, newPath); err != nil {
		t.Fatalf("migration failed: %v", err)
	}
	migrated, err := NewStore(newPath).Load()
	if err != nil {
		t.Fatalf("loading migrated store failed: %v", err)
	}
	if len(migrated.Servers) != 1 || migrated.Servers[0].ID != "github" {
		t.Fatalf("unexpected migrated servers: %+v", migrated.Servers)
	}

	// Target already exists: must not overwrite.
	if err := NewStore(newPath).Save(Registry{
		Version: 1,
		Servers: []MCPServer{
			{ID: "keep-me", Name: "Keep Me", Transport: TransportStdio, Command: "node", EnabledIn: []string{"vscode"}},
		},
	}); err != nil {
		t.Fatalf("failed updating new store: %v", err)
	}
	if err := migrateLegacyRegistry(legacyPath, newPath); err != nil {
		t.Fatalf("migration should no-op when target exists, got %v", err)
	}
	kept, err := NewStore(newPath).Load()
	if err != nil {
		t.Fatalf("reloading new store failed: %v", err)
	}
	if len(kept.Servers) != 1 || kept.Servers[0].ID != "keep-me" {
		t.Fatalf("expected existing target registry not to be overwritten, got %+v", kept.Servers)
	}
}
