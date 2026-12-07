//go:build windows

package main

import (
	"encoding/json"
	"fmt"
	"os"
	"runtime"
	"strconv"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

const (
	queryLimitedInformation  = 0x1000
	processCommandLineInfo   = 60
	systemProcessInfo        = 5
	statusInfoLengthMismatch = 0xc0000004
	filetimeEpochTicks       = 504911232000000000
	maxCommandLineBuffer     = 128 * 1024
	maxProcessTableBuffer    = 16 * 1024 * 1024
)

var (
	ntdll                   = syscall.NewLazyDLL("ntdll.dll")
	queryInformationProcess = ntdll.NewProc("NtQueryInformationProcess")
	querySystemInformation  = ntdll.NewProc("NtQuerySystemInformation")
)

type processRow struct {
	ProcessId           uint32
	ParentProcessId     uint32
	CommandLine         string
	ProcessCreationTime string
}

type unicodeString struct {
	Length        uint16
	MaximumLength uint16
	Buffer        uintptr
}

// The prefix of SYSTEM_PROCESS_INFORMATION through InheritedFromUniqueProcessId.
type systemProcessHeader struct {
	NextEntryOffset uint32
	_               [28]byte
	CreationTime    uint64
	_               [16]byte
	_               unicodeString
	_               int32
	ProcessId       uintptr
	ParentProcessId uintptr
}

func main() {
	for _, proc := range []*syscall.LazyProc{queryInformationProcess, querySystemInformation} {
		if err := proc.Find(); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	}
	rows, err := processRows()
	if err == nil {
		err = json.NewEncoder(os.Stdout).Encode(rows)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func processRows() ([]processRow, error) {
	snapshot, err := readSystemProcessTable()
	if err != nil {
		return nil, err
	}
	headerSize := int(unsafe.Sizeof(systemProcessHeader{}))
	var rows []processRow
	for offset := 0; ; {
		if len(snapshot)-offset < headerSize {
			return nil, fmt.Errorf("truncated system process table at byte %d", offset)
		}
		entry := *(*systemProcessHeader)(unsafe.Pointer(&snapshot[offset]))
		row := processRow{ProcessId: uint32(entry.ProcessId), ParentProcessId: uint32(entry.ParentProcessId)}
		if entry.CreationTime != 0 {
			// Get creation time from the same snapshot as PID and parent, including processes exiting during the scan.
			row.ProcessCreationTime = strconv.FormatUint(entry.CreationTime-entry.CreationTime%10+filetimeEpochTicks, 10)
			row.CommandLine = readProcessCommandLine(row.ProcessId, entry.CreationTime)
		}
		rows = append(rows, row)
		if entry.NextEntryOffset == 0 {
			return rows, nil
		}
		step := int(entry.NextEntryOffset)
		if step < headerSize || step > len(snapshot)-offset {
			return nil, fmt.Errorf("invalid next record in system process table at byte %d", offset)
		}
		offset += step
	}
}

func readSystemProcessTable() ([]byte, error) {
	for size := 64 * 1024; size <= maxProcessTableBuffer; {
		buffer := make([]byte, size)
		var used uint32
		status, _, _ := querySystemInformation.Call(systemProcessInfo, uintptr(unsafe.Pointer(&buffer[0])), uintptr(size), uintptr(unsafe.Pointer(&used)))
		if status == 0 && used > 0 && int(used) <= len(buffer) {
			return buffer[:used], nil
		}
		if status != statusInfoLengthMismatch {
			return nil, fmt.Errorf("NtQuerySystemInformation: status 0x%08x, length %d", status, used)
		}
		size = max(size*2, int(used))
	}
	return nil, fmt.Errorf("system process table exceeds %d bytes", maxProcessTableBuffer)
}

func readProcessCommandLine(pid uint32, creationTime uint64) string {
	handle, err := syscall.OpenProcess(queryLimitedInformation, false, pid)
	if err != nil {
		return ""
	}
	defer syscall.CloseHandle(handle)
	var created, exited, kernel, user syscall.Filetime
	if syscall.GetProcessTimes(handle, &created, &exited, &kernel, &user) != nil {
		return ""
	}
	// Never attach the command line of a reused PID to a record from the snapshot.
	if uint64(created.HighDateTime)<<32|uint64(created.LowDateTime) != creationTime {
		return ""
	}
	return readCommandLine(handle)
}

func readCommandLine(handle syscall.Handle) string {
	var required uint32
	queryInformationProcess.Call(uintptr(handle), processCommandLineInfo, 0, 0, uintptr(unsafe.Pointer(&required)))
	if required < uint32(unsafe.Sizeof(unicodeString{})) || required > maxCommandLineBuffer {
		return ""
	}
	buffer := make([]byte, required)
	status, _, _ := queryInformationProcess.Call(
		uintptr(handle), processCommandLineInfo, uintptr(unsafe.Pointer(&buffer[0])),
		uintptr(required), uintptr(unsafe.Pointer(&required)),
	)
	if status != 0 {
		return ""
	}
	value := *(*unicodeString)(unsafe.Pointer(&buffer[0]))
	address := uintptr(unsafe.Pointer(&buffer[0]))
	if value.Length == 0 || value.Length%2 != 0 || value.Buffer < address {
		return ""
	}
	offset := value.Buffer - address
	if offset+uintptr(value.Length) > uintptr(len(buffer)) || offset%2 != 0 {
		return ""
	}
	decoded := utf16.Decode(unsafe.Slice((*uint16)(unsafe.Pointer(&buffer[offset])), int(value.Length/2)))
	runtime.KeepAlive(buffer)
	return string(decoded)
}
