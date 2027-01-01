package main

import (
	"context"
	"fmt"
	"time"

	"mcp-rack/internal/adapters"
	"mcp-rack/internal/health"
	"mcp-rack/internal/registry"
)

type App struct {
	ctx   context.Context
	store *registry.Store
}

func NewApp() (*App, error) {
	store, err := registry.NewDefaultStore()
	if err != nil {
		return nil, err
	}
	return &App{store: store}, nil
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

func (a *App) GetRegistry() (registry.Registry, error) {
	return a.store.Load()
}

func (a *App) SaveServer(server registry.MCPServer) (registry.Registry, error) {
	reg, err := a.store.Load()
	if err != nil {
		return registry.Registry{}, err
	}

	updated := false
	for i := range reg.Servers {
		if reg.Servers[i].ID == server.ID {
			reg.Servers[i] = server
			updated = true
			break
		}
	}
	if !updated {
		reg.Servers = append(reg.Servers, server)
	}

	if err := a.store.Save(reg); err != nil {
		return registry.Registry{}, err
	}
	return reg, nil
}

func (a *App) DeleteServer(serverID string) (registry.Registry, error) {
	reg, err := a.store.Load()
	if err != nil {
		return registry.Registry{}, err
	}

	filtered := make([]registry.MCPServer, 0, len(reg.Servers))
	for _, srv := range reg.Servers {
		if srv.ID != serverID {
			filtered = append(filtered, srv)
		}
	}
	reg.Servers = filtered

	if err := a.store.Save(reg); err != nil {
		return registry.Registry{}, err
	}
	return reg, nil
}

func (a *App) DetectClients() ([]adapters.ClientInfo, error) {
	return adapters.DetectWindowsClients()
}

func (a *App) ImportDetectedServers() (adapters.ImportSummary, error) {
	clients, err := adapters.DetectWindowsClients()
	if err != nil {
		return adapters.ImportSummary{}, err
	}
	reg, err := a.store.Load()
	if err != nil {
		return adapters.ImportSummary{}, err
	}

	summary, err := adapters.ImportFromClients(clients, reg)
	if err != nil {
		return adapters.ImportSummary{}, err
	}
	if summary.ImportedCount > 0 || summary.MergedCount > 0 {
		if err := a.store.Save(summary.Registry); err != nil {
			return adapters.ImportSummary{}, err
		}
	}
	return summary, nil
}

func (a *App) PreviewClientSync(clientID string) (adapters.DiffPreview, error) {
	clients, err := adapters.DetectWindowsClients()
	if err != nil {
		return adapters.DiffPreview{}, err
	}
	reg, err := a.store.Load()
	if err != nil {
		return adapters.DiffPreview{}, err
	}

	for _, c := range clients {
		if string(c.ID) == clientID {
			return adapters.BuildSyncPreview(c, reg.Servers)
		}
	}
	return adapters.DiffPreview{}, fmt.Errorf("unknown client id: %s", clientID)
}

func (a *App) ApplyClientSync(preview adapters.DiffPreview) error {
	return adapters.ApplySync(preview)
}

func (a *App) ProbeServer(server registry.MCPServer, timeoutSeconds int) health.ProbeResult {
	if timeoutSeconds <= 0 {
		timeoutSeconds = 20
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return health.ProbeServer(ctx, server, time.Duration(timeoutSeconds)*time.Second)
}
