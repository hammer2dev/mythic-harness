import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const E2E_RUN_ID_ARG_NAME = "--mythic-harness-e2e-run-id";
const E2E_HOME_ARG_NAME = "--mythic-harness-e2e-home";
const E2E_PROCESS_SCAN_MAX_BUFFER_BYTES = 20 * 1024 * 1024;
// 各分片共享 Windows 查询锁。每次扫描的回退和退避都计入总时限。
const E2E_PROCESS_SCAN_ATTEMPTS = 12;
const E2E_PROCESS_SCAN_RETRY_DELAY_MS = 500;
const WINDOWS_PROCESS_SCAN_BUDGET_MS = 30_000;
const WINDOWS_PROCESS_SCAN_POLL_BUDGET_MS = 4_000;
const WINDOWS_PROCESS_SCAN_COMMAND_TIMEOUT_MS = 8_000;
const WINDOWS_PROCESS_SCAN_LOCK_NAME = "Local\\MythicHarness.WindowsE2E.ProcessScan";
const WINDOWS_PROCESS_SCAN_LOCK_TIMEOUT = "Windows E2E process scan lock timed out";
const WINDOWS_PROCESS_SCAN_TIMEOUT = "Windows E2E process scan timed out";
const WINDOWS_PROCESS_SNAPSHOT_PATH_ENV = "MYTHIC_HARNESS_E2E_WINDOWS_PROCESS_SNAPSHOT_PATH";

type ProcessScanCommand = (command: string, args: string[], timeoutMs?: number) => string;
type AsyncProcessScanCommand = (
  command: string,
  args: string[],
  timeoutMs?: number,
) => Promise<string>;

export interface E2EProcessInfo {
  command: string;
  pid: number;
  ppid: number;
  startedAt?: string;
}

export interface E2EProcessCleanupIdentity {
  chromiumProfileRootDir?: string;
  currentPid?: number;
  homeDir: string;
  /**
   * 完整 run 收尾需要回收遗留的 ChromeDriver；但单次 reload 必须让 driver 存活以复用
   * 同一 WDIO service。调用方可关闭该父链补齐，避免 exit barrier 误等 driver 自己退出。
   */
  includeChromeDriverAncestors?: boolean;
  rootPids?: number[];
  rootProcessStartTimes?: ReadonlyMap<number, string>;
  runId?: string | null;
}

export interface E2EProcessScanOptions {
  platform?: NodeJS.Platform;
  /** 退出屏障轮询里只做一次快速扫描，避免 6 次重试把 100ms 轮询拖成长阻塞。 */
  maxAttempts?: number;
  timeoutMs?: number;
  runCommand?: ProcessScanCommand;
}

export interface E2EAsyncProcessScanOptions {
  platform?: NodeJS.Platform;
  runCommand?: AsyncProcessScanCommand;
}

/** 只有 WMI/CIM 自身不可用才允许调用方降级；配置/实现错误必须继续冒泡。 */
export function isWindowsProcessScanUnavailableError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const failure = error as NodeJS.ErrnoException & { killed?: boolean; stderr?: string };
  if (
    failure.code === "ETIMEDOUT" ||
    failure.killed === true ||
    failure.message === WINDOWS_PROCESS_SCAN_TIMEOUT
  ) {
    return true;
  }
  const diagnostic = readProcessScanDiagnostic(failure);
  return (
    /0x800410(?:32|6c)\b|WMI process scan: (?:CallCanceled|QuotaViolation|-2147217300)\b/iu.test(
      diagnostic,
    ) ||
    diagnostic.split(/\r?\n/u).some((line) => line.trim() === WINDOWS_PROCESS_SCAN_LOCK_TIMEOUT)
  );
}

function readProcessScanDiagnostic(failure: Error & { stderr?: string }) {
  // execFile 的 message 包含整个 PowerShell 脚本，使用 stderr 中实际输出的错误。
  return failure.stderr ?? (failure.message.startsWith("Command failed:") ? "" : failure.message);
}

export function buildE2ERunIdArg(runId: string) {
  return `${E2E_RUN_ID_ARG_NAME}=${runId}`;
}

export function createWindowsE2EHomeMarkerArg(homeDir: string) {
  return `${E2E_HOME_ARG_NAME}=${homeDir}`;
}

export function buildWindowsTaskkillArgs(pids: number[]) {
  const uniquePids = [...new Set(pids)].filter((pid) => Number.isInteger(pid) && pid > 0);
  return [...uniquePids.flatMap((pid) => ["/PID", String(pid)]), "/T", "/F"];
}

export function collectWindowsE2EProcessTreePids(
  output: string,
  identity: E2EProcessCleanupIdentity,
) {
  return collectE2EProcessTreePids(parseWindowsProcessRows(output), identity);
}

export function listE2EProcessTreePids(
  identity: E2EProcessCleanupIdentity,
  options: E2EProcessScanOptions = {},
) {
  return collectE2EProcessTreePids(readProcessSnapshot(options), identity);
}

export function listE2EProcessTree(
  identity: E2EProcessCleanupIdentity,
  options: E2EProcessScanOptions = {},
) {
  const snapshot = readProcessSnapshot(options);
  const targetPids = new Set(collectE2EProcessTreePids(snapshot, identity));
  return snapshot.filter(({ pid }) => targetPids.has(pid));
}

function readProcessSnapshot(options: E2EProcessScanOptions) {
  const platform = options.platform ?? process.platform;
  const runCommand = options.runCommand ?? runProcessScanCommand;
  if (platform !== "win32") {
    return parsePosixProcessRows(runCommand("ps", ["-axo", "pid=,ppid=,command="]));
  }
  const nativeSnapshotPath = process.env[WINDOWS_PROCESS_SNAPSHOT_PATH_ENV]?.trim();
  if (!nativeSnapshotPath) return runWindowsProcessScan(runCommand, options);
  const timeoutMs = Math.min(
    options.timeoutMs ??
      (options.maxAttempts === 1
        ? WINDOWS_PROCESS_SCAN_POLL_BUDGET_MS
        : WINDOWS_PROCESS_SCAN_COMMAND_TIMEOUT_MS),
    WINDOWS_PROCESS_SCAN_COMMAND_TIMEOUT_MS,
  );
  if (timeoutMs <= 0) throw new Error(WINDOWS_PROCESS_SCAN_TIMEOUT);
  return parseWindowsProcessSnapshot(runCommand(nativeSnapshotPath, [], timeoutMs));
}

export async function listSystemProcesses(
  options: E2EAsyncProcessScanOptions = {},
): Promise<E2EProcessInfo[]> {
  const platform = options.platform ?? process.platform;
  const runCommand = options.runCommand ?? runProcessScanCommandAsync;
  if (platform !== "win32") {
    return parsePosixProcessRows(await runCommand("ps", ["-axo", "pid=,ppid=,command="]));
  }
  const nativeSnapshotPath = process.env[WINDOWS_PROCESS_SNAPSHOT_PATH_ENV]?.trim();
  if (!nativeSnapshotPath) return await runWindowsProcessScanAsync(runCommand);
  const output = await runCommand(nativeSnapshotPath, [], WINDOWS_PROCESS_SCAN_COMMAND_TIMEOUT_MS);
  return parseWindowsProcessSnapshot(output);
}

export function collectProcessTreeByRootPids(
  processes: E2EProcessInfo[],
  rootPids: number[],
): E2EProcessInfo[] {
  const processPids = new Set(processes.map((item) => item.pid));
  const targetPids = new Set(
    rootPids.filter((pid) => Number.isInteger(pid) && pid > 0 && processPids.has(pid)),
  );

  let changed = true;
  while (changed) {
    changed = false;
    for (const item of processes) {
      if (!targetPids.has(item.pid) && targetPids.has(item.ppid)) {
        targetPids.add(item.pid);
        changed = true;
      }
    }
  }

  return processes
    .filter((item) => targetPids.has(item.pid))
    .sort((left, right) => left.pid - right.pid);
}

export function collectE2EProcessTreePids(
  processes: E2EProcessInfo[],
  identity: E2EProcessCleanupIdentity,
) {
  const unverifiable = processes.find(
    (item) => identity.rootProcessStartTimes?.has(item.pid) && !item.startedAt,
  );
  if (unverifiable) {
    throw new Error(
      `Windows E2E process scan could not verify start time for PID ${unverifiable.pid}`,
    );
  }
  const excludedPids = collectCurrentProcessAncestorPids(
    processes,
    identity.currentPid ?? process.pid,
  );
  const processPids = new Set(processes.map((item) => item.pid));
  // Bug 原因：macOS Electron main 的实际命令行不保证保留 appArgs identity marker；
  // reload 已从 main bridge 取得权威 PID，必须允许它作为显式根，再递归收集全部后代。
  const targetPids = new Set([
    ...(identity.rootPids ?? []).filter(
      (pid) => Number.isInteger(pid) && pid > 0 && processPids.has(pid) && !excludedPids.has(pid),
    ),
    ...processes
      .filter(
        (item) =>
          !excludedPids.has(item.pid) &&
          ((item.startedAt && identity.rootProcessStartTimes?.get(item.pid) === item.startedAt) ||
            isCurrentE2EProcessCleanupRoot(item.command, identity)),
      )
      .map((item) => item.pid),
  ]);

  const processByPid = new Map(processes.map((item) => [item.pid, item]));
  const seedPids = Array.from(targetPids);
  for (const seedPid of seedPids) {
    let current = processByPid.get(seedPid);
    while (current && current.ppid > 1) {
      const parent = processByPid.get(current.ppid);
      if (
        !parent ||
        excludedPids.has(parent.pid) ||
        !matchesProcessParentStartTime(parent, current) ||
        !isE2EProcessAncestorCandidate(
          parent.command,
          identity.includeChromeDriverAncestors !== false,
        )
      ) {
        break;
      }
      // Bug 根因：macOS 会把 Electron main 的命令行收敛成 `Mythic-Harness E2E`，
      // ChromeDriver 也不携带 appArgs；只有 renderer/utility 还保留当前 run 的
      // profile/HOME。精确命中后代后必须反向补齐父链，否则只能杀 renderer，
      // markerless main/ChromeDriver 会跨 worker 存活并持续重建窗口。
      targetPids.add(parent.pid);
      current = parent;
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const item of processes) {
      if (
        !targetPids.has(item.pid) &&
        targetPids.has(item.ppid) &&
        !excludedPids.has(item.pid) &&
        matchesProcessParentStartTime(processByPid.get(item.ppid), item)
      ) {
        targetPids.add(item.pid);
        changed = true;
      }
    }
  }

  return [...targetPids].sort((left, right) => right - left);
}

function matchesProcessParentStartTime(parent: E2EProcessInfo | undefined, child: E2EProcessInfo) {
  // Windows 的 ParentProcessId 可能指向复用该 PID 的新进程。
  return (
    !parent?.startedAt || !child.startedAt || BigInt(parent.startedAt) <= BigInt(child.startedAt)
  );
}

function isE2EProcessAncestorCandidate(command: string, includeChromeDriverAncestors: boolean) {
  const normalizedCommand = command.trim().replaceAll("\\", "/").toLowerCase();
  return (
    (includeChromeDriverAncestors &&
      /(?:^|\/)chromedriver(?:\.exe)?(?:\s|$)/u.test(normalizedCommand)) ||
    /(?:^|\/)electron(?:\.exe)?(?:\s|$)/u.test(normalizedCommand) ||
    /(?:^|\/)mythic-harness e2e(?:\.exe)?(?:\s|$)/u.test(normalizedCommand)
  );
}

export function isCurrentE2EProcessCleanupRoot(
  command: string,
  identity: E2EProcessCleanupIdentity,
) {
  const normalizedCommand = command.toLowerCase();
  if (normalizedCommand.includes("@wdio/cli") || normalizedCommand.includes("wdio.conf.ts")) {
    return false;
  }

  const runId = identity.runId?.trim();
  if (runId && isCommandMarkerPresent(command, buildE2ERunIdArg(runId))) {
    return true;
  }

  // Bug 原因：main 改名后丢失启动参数，Chromium 子进程只保留 run cache 下的
  // profile，不包含 HOME；用当前 run 独占的 profile 路径找回父链，避免漏清 main。
  const chromiumProfileRootDir = identity.chromiumProfileRootDir?.trim();
  if (chromiumProfileRootDir && isCommandPathPresent(command, chromiumProfileRootDir)) {
    return true;
  }

  const homeDir = identity.homeDir.trim();
  if (!homeDir) {
    return false;
  }

  if (buildE2EHomeArgMarkers(homeDir).some((marker) => isCommandMarkerPresent(command, marker))) {
    return true;
  }

  return buildE2EHomePathMarkers(homeDir).some((marker) => isCommandPathPresent(command, marker));
}

function parseWindowsProcessRows(output: string): E2EProcessInfo[] {
  if (!output.trim()) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(output) as unknown;
  } catch {
    return [];
  }

  const rows = Array.isArray(parsed) ? parsed : [parsed];
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") {
      return [];
    }
    const record = row as Record<string, unknown>;
    const pid = Number(record.ProcessId);
    const parentPid = Number(record.ParentProcessId);
    if (!Number.isInteger(pid) || !Number.isInteger(parentPid)) {
      return [];
    }
    return [
      {
        command: typeof record.CommandLine === "string" ? record.CommandLine : "",
        pid,
        ppid: parentPid,
        ...(typeof record.ProcessCreationTime === "string" &&
        /^\d+$/u.test(record.ProcessCreationTime)
          ? { startedAt: record.ProcessCreationTime }
          : {}),
      },
    ];
  });
}

function parsePosixProcessRows(output: string): E2EProcessInfo[] {
  return output
    .split("\n")
    .map((line) => line.match(/^\s*(\d+)\s+(\d+)\s+(.+)$/u))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({
      command: match[3] ?? "",
      pid: Number(match[1]),
      ppid: Number(match[2]),
    }))
    .filter((item) => Number.isInteger(item.pid) && Number.isInteger(item.ppid));
}

function sleepSync(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function windowsProcessScanArgs(cmdlet: string, timeoutMs: number): string[] {
  const lockWaitMs = Math.max(0, timeoutMs - 2_500);
  const script = [
    "$ErrorActionPreference = 'Stop'",
    "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
    `$mutex = [Threading.Mutex]::new($false, '${WINDOWS_PROCESS_SCAN_LOCK_NAME}')`,
    "$locked = $false",
    "try {",
    `  try { $locked = $mutex.WaitOne(${lockWaitMs}) } catch [Threading.AbandonedMutexException] { $locked = $true }`,
    `  if (!$locked) { [Console]::Error.WriteLine('${WINDOWS_PROCESS_SCAN_LOCK_TIMEOUT}'); exit 1 }`,
    `  $rows = @(${cmdlet} Win32_Process -Property ProcessId,ParentProcessId,CommandLine,CreationDate |`,
    "    Select-Object ProcessId,ParentProcessId,CommandLine,@{Name='ProcessCreationTime';Expression={",
    "      $created = $_.CreationDate",
    "      if ($created -is [DateTime]) { return [string]$created.ToUniversalTime().Ticks }",
    "      if ($created) { return [string]([System.Management.ManagementDateTimeConverter]::ToDateTime($created).ToUniversalTime().Ticks) }",
    "    }})",
    "  ConvertTo-Json -InputObject $rows -Compress",
    "} catch {",
    "  [Console]::Error.WriteLine([string]$_.FullyQualifiedErrorId)",
    "  if ($_.Exception.ErrorCode) { [Console]::Error.WriteLine('WMI process scan: ' + $_.Exception.ErrorCode) }",
    "  throw",
    "} finally { if ($locked) { $mutex.ReleaseMutex() }; $mutex.Dispose() }",
  ].join("\n");
  return ["-NoProfile", "-NonInteractive", "-Command", script];
}

function* windowsProcessScanSteps(
  maxAttempts: number,
  timeoutMs: number,
): Generator<{ command: string; args: string[]; commandTimeoutMs: number } | { delayMs: number }> {
  const deadline = performance.now() + timeoutMs;
  const commands = [
    ["powershell.exe", "Get-CimInstance"],
    ["pwsh", "Get-CimInstance"],
    // Get-CimInstance 在大量进程同时退出时偶发 0x80041032；旧 WMI 客户端通常仍能返回同一投影。
    ["powershell.exe", "Get-WmiObject"],
  ] as const;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    for (const [command, cmdlet] of commands) {
      const commandTimeoutMs = Math.min(
        WINDOWS_PROCESS_SCAN_COMMAND_TIMEOUT_MS,
        Math.floor(deadline - performance.now()),
      );
      if (commandTimeoutMs <= 0) return;
      yield {
        command,
        args: windowsProcessScanArgs(cmdlet, commandTimeoutMs),
        commandTimeoutMs,
      } as const;
    }
    const delayMs = Math.min(
      E2E_PROCESS_SCAN_RETRY_DELAY_MS * (attempt + 1),
      Math.floor(deadline - performance.now()),
    );
    if (attempt < maxAttempts - 1 && delayMs > 0) yield { delayMs } as const;
  }
}

function parseWindowsProcessSnapshot(output: string) {
  const rows = parseWindowsProcessRows(output);
  if (rows.length === 0) throw new Error("Windows E2E process scan returned no process rows");
  return rows;
}

function processScanErrorPriority(error: unknown) {
  if (!error) return 0;
  if ((error as NodeJS.ErrnoException).code === "ENOENT") return 1;
  // CIM 只有通用错误时，另一条回退报告的明确取消或配额错误提供了更具体的诊断。
  if (
    error instanceof Error &&
    /HRESULT 0x80004005,.*GetCimInstanceCommand/iu.test(readProcessScanDiagnostic(error))
  ) {
    return 2;
  }
  return isWindowsProcessScanUnavailableError(error) ? 3 : 4;
}

function preferProcessScanError(previous: unknown, failure: unknown) {
  return processScanErrorPriority(failure) > processScanErrorPriority(previous)
    ? failure
    : previous;
}

function runWindowsProcessScan(
  runCommand: ProcessScanCommand,
  { maxAttempts = E2E_PROCESS_SCAN_ATTEMPTS, timeoutMs }: E2EProcessScanOptions,
) {
  const defaultBudget =
    maxAttempts === 1 ? WINDOWS_PROCESS_SCAN_POLL_BUDGET_MS : WINDOWS_PROCESS_SCAN_BUDGET_MS;
  // Reload passes the time left in its exit barrier. A shorter implicit budget can
  // expire while waiting for another shard's scan to release the Windows mutex.
  const budget = Math.min(timeoutMs ?? defaultBudget, WINDOWS_PROCESS_SCAN_BUDGET_MS);
  let failure: unknown = null;
  for (const step of windowsProcessScanSteps(maxAttempts, budget)) {
    if ("delayMs" in step) {
      if (!isWindowsProcessScanUnavailableError(failure)) break;
      sleepSync(step.delayMs);
      continue;
    }
    try {
      return parseWindowsProcessSnapshot(
        runCommand(step.command, step.args, step.commandTimeoutMs),
      );
    } catch (error) {
      failure = preferProcessScanError(failure, error);
    }
  }
  throw failure ?? new Error(WINDOWS_PROCESS_SCAN_TIMEOUT);
}

async function runWindowsProcessScanAsync(runCommand: AsyncProcessScanCommand) {
  let failure: unknown = null;
  for (const step of windowsProcessScanSteps(
    E2E_PROCESS_SCAN_ATTEMPTS,
    WINDOWS_PROCESS_SCAN_BUDGET_MS,
  )) {
    if ("delayMs" in step) {
      if (!isWindowsProcessScanUnavailableError(failure)) break;
      await waitE2EDelay(step.delayMs);
      continue;
    }
    try {
      return parseWindowsProcessSnapshot(
        await runCommand(step.command, step.args, step.commandTimeoutMs),
      );
    } catch (error) {
      failure = preferProcessScanError(failure, error);
    }
  }
  throw failure ?? new Error(WINDOWS_PROCESS_SCAN_TIMEOUT);
}

function runProcessScanCommand(command: string, args: string[], timeoutMs?: number) {
  return execFileSync(command, args, {
    encoding: "utf-8",
    maxBuffer: E2E_PROCESS_SCAN_MAX_BUFFER_BYTES,
    stdio: ["ignore", "pipe", "pipe"],
    timeout: timeoutMs,
    windowsHide: true,
  });
}

async function runProcessScanCommandAsync(
  command: string,
  args: string[],
  timeoutMs?: number,
): Promise<string> {
  const { stdout } = await execFileAsync(command, args, {
    encoding: "utf-8",
    maxBuffer: E2E_PROCESS_SCAN_MAX_BUFFER_BYTES,
    timeout: timeoutMs,
    windowsHide: true,
  });
  return stdout;
}

function collectCurrentProcessAncestorPids(processes: E2EProcessInfo[], currentPid: number) {
  const byPid = new Map(processes.map((item) => [item.pid, item]));
  const pids = new Set<number>([currentPid]);
  let current = byPid.get(currentPid);
  while (current && current.ppid > 0 && !pids.has(current.ppid)) {
    pids.add(current.ppid);
    current = byPid.get(current.ppid);
  }
  return pids;
}

function buildE2EHomeArgMarkers(homeDir: string) {
  return buildE2EHomePathMarkers(homeDir).map(createWindowsE2EHomeMarkerArg);
}

function buildE2EHomePathMarkers(homeDir: string) {
  return uniqueStrings([homeDir, homeDir.replaceAll("\\", "/"), homeDir.replaceAll("/", "\\")]);
}

function isCommandMarkerPresent(command: string, marker: string) {
  if (!marker) {
    return false;
  }

  let index = command.indexOf(marker);
  while (index >= 0) {
    if (
      hasCommandBoundary(command[index - 1]) &&
      hasCommandBoundary(command[index + marker.length])
    ) {
      return true;
    }
    index = command.indexOf(marker, index + marker.length);
  }
  return false;
}

function isCommandPathPresent(command: string, marker: string) {
  const normalizedCommand = normalizePathForComparison(command);
  const normalizedMarker = normalizePathForComparison(marker);
  let index = normalizedCommand.indexOf(normalizedMarker);
  while (index >= 0) {
    const before = normalizedCommand[index - 1];
    const after = normalizedCommand[index + normalizedMarker.length];
    // 修复原因：共享 app 路径不能作为 identity；HOME 必须按完整路径边界匹配，
    // 同时允许命令行继续引用 HOME 下的配置文件，避免 current 命中 current-copy。
    if (isHomeBoundaryBefore(before) && isHomeBoundaryAfter(after)) {
      return true;
    }
    index = normalizedCommand.indexOf(normalizedMarker, index + normalizedMarker.length);
  }
  return false;
}

function normalizePathForComparison(value: string) {
  return value.trim().replaceAll("\\", "/").replace(/\/+$/u, "").toLowerCase();
}

function isHomeBoundaryBefore(char: string | undefined) {
  return char === undefined || /[\s"'=]/u.test(char);
}

function isHomeBoundaryAfter(char: string | undefined) {
  return char === undefined || /[\s/"']/u.test(char);
}

function hasCommandBoundary(char: string | undefined) {
  return char === undefined || !/[A-Za-z0-9._~:/\\-]/u.test(char);
}

function uniqueStrings(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

/**
 * E2E runner 里被 await 的等待（等待残留进程退出、重试删除 HOME）。
 *
 * Bug 根因：原实现（wdio.conf.ts 的 delay）给计时器 unref。onComplete 强杀残留 Electron 时，进程里
 * 只剩这个计时器，事件循环为空，Node 在等待中途直接以 0 退出：summary 没写、退出看门狗没装、
 * WDIO 也没按失败结果退出，本机 Docker runner 因此把失败的 spec 报成 PASS。
 * 修法：被等待的计时器保持 ref。等待本身有界（调用方的超时循环），兜底退出仍由 onComplete 看门狗负责。
 */
export function waitE2EDelay(ms: number): Promise<void> {
  return new Promise<void>((resolveDelay) => setTimeout(resolveDelay, Math.max(ms, 0)));
}
