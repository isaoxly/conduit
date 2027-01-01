//go:build !windows

package health

import "os/exec"

func configurePlatformCmd(_ *exec.Cmd) {}
