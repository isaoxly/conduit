//go:build windows

package health

import (
	"os/exec"
	"syscall"
)

func configurePlatformCmd(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
}
