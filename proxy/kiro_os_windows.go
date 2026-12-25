//go:build windows

package proxy

import (
	"fmt"
	"syscall"
	"unsafe"
)

// kiroOSRelease is the operating-system release for the SDK user agent, in
// the form Node's os.release() returns on Windows: major.minor.build
// (e.g. "10.0.26300").
func kiroOSRelease() string {
	if v, err := windowsOSBuild(); err == nil && v != "" {
		return v
	}
	return "10.0.26300"
}

// windowsOSBuild returns the Windows version through RtlGetVersion, which
// reports the real OS version; the manifest's compatibility layer does not
// rewrite it the way it does GetVersionEx.
func windowsOSBuild() (string, error) {
	var vi struct {
		Size          uint32
		Major, Minor  uint32
		Build         uint32
		Platform      uint32
		CSDVersion    [128]uint16
	}
	vi.Size = uint32(unsafe.Sizeof(vi))
	r1, _, _ := syscall.NewLazyDLL("ntdll.dll").NewProc("RtlGetVersion").Call(uintptr(unsafe.Pointer(&vi)))
	if r1 != 0 {
		return "", errOSReleaseUnavailable
	}
	return fmt.Sprintf("%d.%d.%d", vi.Major, vi.Minor, vi.Build), nil
}

type errString string

func (e errString) Error() string { return string(e) }

const errOSReleaseUnavailable = errString("os release unavailable")
