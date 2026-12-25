//go:build darwin || freebsd || netbsd || openbsd || dragonfly

package proxy

import (
	"runtime"
	"strings"
	"syscall"
)

// kiroOSRelease is the operating-system release for the SDK user agent, in
// the form Node's os.release() returns: the kern.osrelease sysctl, which is
// the Darwin kernel version on macOS (e.g. "24.6.0").
func kiroOSRelease() string {
	if v, err := syscall.Sysctl("kern.osrelease"); err == nil {
		if r := strings.TrimSpace(v); r != "" {
			return r
		}
	}
	if runtime.GOOS == "darwin" {
		return "24.6.0"
	}
	return "13.2"
}
