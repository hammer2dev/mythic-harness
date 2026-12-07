const MYTHIC_HARNESS_PROCESS_PREFIX = "mythic-harness";
const MAX_PROCESS_NAME_SEGMENT_LENGTH = 24;

function sanitizeProcessNameSegment(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!normalized) {
    return null;
  }

  return normalized.slice(0, MAX_PROCESS_NAME_SEGMENT_LENGTH);
}

function joinMythicHarnessProcessName(...segments: Array<string | null | undefined>): string {
  const sanitizedSegments = segments
    .map((segment) => sanitizeProcessNameSegment(segment))
    .filter((segment): segment is string => Boolean(segment));
  return [MYTHIC_HARNESS_PROCESS_PREFIX, ...sanitizedSegments].join("-");
}

function pickWorkspaceTag(workspacePath: string | null | undefined): string | undefined {
  const trimmedPath = workspacePath?.trim();
  if (!trimmedPath) {
    return undefined;
  }

  const parts = trimmedPath.split(/[\\/]+/).filter(Boolean);
  return parts.at(-1) ?? trimmedPath;
}

export function formatMythicHarnessMainProcessName(): string {
  return joinMythicHarnessProcessName("main");
}

export function formatMythicHarnessGpuProcessName(): string {
  return joinMythicHarnessProcessName("gpu");
}

export function formatMythicHarnessHostProcessName(label?: string): string {
  return joinMythicHarnessProcessName("host", label);
}

export function formatMythicHarnessRendererProcessName(windowTitle?: string): string {
  const normalizedTitle = windowTitle?.trim();
  if (!normalizedTitle || normalizedTitle === "Mythic-Harness") {
    return joinMythicHarnessProcessName("renderer", "main");
  }

  if (normalizedTitle === "Resource Manager") {
    return joinMythicHarnessProcessName("renderer", "resource-manager");
  }

  const remoteWindowPrefix = "Mythic-Harness - ";
  if (normalizedTitle.startsWith(remoteWindowPrefix)) {
    return joinMythicHarnessProcessName(
      "renderer",
      "remote",
      normalizedTitle.slice(remoteWindowPrefix.length),
    );
  }

  return joinMythicHarnessProcessName("renderer", normalizedTitle);
}

export function formatMythicHarnessAgentProcessName(provider: string, workspacePath?: string): string {
  return joinMythicHarnessProcessName("agent", provider, pickWorkspaceTag(workspacePath));
}

export function formatMythicHarnessUtilityProcessName(name?: string, type = "utility"): string {
  return joinMythicHarnessProcessName(type, name);
}
