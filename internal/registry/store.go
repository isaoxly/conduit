package registry

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

type TransportType string

const (
	TransportStdio TransportType = "stdio"
	TransportHTTP  TransportType = "http"
)

type MCPServer struct {
	ID        string            `json:"id"`
	Name      string            `json:"name"`
	Transport TransportType     `json:"transport"`
	Command   string            `json:"command,omitempty"`
	Args      []string          `json:"args,omitempty"`
	URL       string            `json:"url,omitempty"`
	Env       map[string]string `json:"env,omitempty"`
	EnabledIn []string          `json:"enabledIn"`
}

type Registry struct {
	Version int         `json:"version"`
	Servers []MCPServer `json:"servers"`
}

type Store struct {
	path string
}

func NewStore(path string) *Store {
	return &Store{path: path}
}

func NewDefaultStore() (*Store, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, fmt.Errorf("resolving user home directory: %w", err)
	}
	targetPath := filepath.Join(home, ".conduit", "registry.json")
	legacyPath := filepath.Join(home, ".mcp-rack", "registry.json")
	if err := migrateLegacyRegistry(legacyPath, targetPath); err != nil {
		return nil, fmt.Errorf("migrating legacy registry: %w", err)
	}
	return NewStore(targetPath), nil
}

// migrateLegacyRegistry copies ~/.mcp-rack/registry.json to ~/.conduit/registry.json
// when the new file does not yet exist, leaving the legacy file intact as a backup.
func migrateLegacyRegistry(legacyPath, targetPath string) error {
	if _, err := os.Stat(targetPath); err == nil {
		return nil
	} else if !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("checking target registry %s: %w", targetPath, err)
	}

	data, err := os.ReadFile(legacyPath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return fmt.Errorf("reading legacy registry %s: %w", legacyPath, err)
	}

	if err := os.MkdirAll(filepath.Dir(targetPath), 0o700); err != nil {
		return fmt.Errorf("creating directory for %s: %w", targetPath, err)
	}
	tmpPath := targetPath + ".tmp"
	if err := os.WriteFile(tmpPath, data, 0o600); err != nil {
		return fmt.Errorf("writing temp registry %s: %w", tmpPath, err)
	}
	if err := os.Rename(tmpPath, targetPath); err != nil {
		_ = os.Remove(tmpPath)
		return fmt.Errorf("moving temp registry to %s: %w", targetPath, err)
	}
	return nil
}

func (s *Store) Load() (Registry, error) {
	data, err := os.ReadFile(s.path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return Registry{Version: 1, Servers: []MCPServer{}}, nil
		}
		return Registry{}, fmt.Errorf("reading registry: %w", err)
	}

	var reg Registry
	if err := json.Unmarshal(data, &reg); err != nil {
		return Registry{}, fmt.Errorf("parsing registry json: %w", err)
	}
	if reg.Servers == nil {
		reg.Servers = []MCPServer{}
	}
	return reg, nil
}

func (s *Store) Save(reg Registry) error {
	if reg.Version == 0 {
		reg.Version = 1
	}
	if err := os.MkdirAll(filepath.Dir(s.path), 0o700); err != nil {
		return fmt.Errorf("creating registry directory: %w", err)
	}

	payload, err := json.MarshalIndent(reg, "", "  ")
	if err != nil {
		return fmt.Errorf("encoding registry: %w", err)
	}
	return AtomicWriteWithBackup(s.path, payload)
}

func AtomicWriteWithBackup(targetPath string, content []byte) error {
	if err := os.MkdirAll(filepath.Dir(targetPath), 0o755); err != nil {
		return fmt.Errorf("creating parent directory: %w", err)
	}

	if existing, err := os.ReadFile(targetPath); err == nil {
		backupPath := fmt.Sprintf("%s.%s.bak", targetPath, time.Now().Format("20060102-150405"))
		if writeErr := os.WriteFile(backupPath, existing, 0o600); writeErr != nil {
			return fmt.Errorf("creating backup %s: %w", backupPath, writeErr)
		}
	}

	tmpPath := targetPath + ".tmp"
	if err := os.WriteFile(tmpPath, content, 0o600); err != nil {
		return fmt.Errorf("writing temp file: %w", err)
	}
	if err := os.Rename(tmpPath, targetPath); err != nil {
		_ = os.Remove(tmpPath)
		return fmt.Errorf("replacing target file atomically: %w", err)
	}
	return nil
}

// ResolveWindowsCommand resolves short commands (npx, uvx, node) to absolute paths
// to avoid PATH inheritance issues in sandboxed Windows MSIX installs.
func ResolveWindowsCommand(command string) (string, error) {
	if filepath.IsAbs(command) {
		return command, nil
	}
	resolved, err := exec.LookPath(command)
	if err != nil {
		return command, fmt.Errorf("command %q not found in PATH: %w", command, err)
	}
	return resolved, nil
}
