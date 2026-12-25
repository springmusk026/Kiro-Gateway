//go:build linux

package proxy

import (
	"os"
	"strings"
)

// kiroOSRelease is the operating-system release for the SDK user agent, in
// the form Node's os.release() returns: the uname release (e.g. "6.6.87").
func kiroOSRelease() string {
	// /proc/sys/kernel/osrelease is the uname release; reading it avoids the
	// per-architecture element type of syscall.Utsname.
	if b, err := os.ReadFile("/proc/sys/kernel/osrelease"); err == nil {
		if r := strings.TrimSpace(string(b)); r != "" {
			return r
		}
	}
	return "6.6.87"
}
