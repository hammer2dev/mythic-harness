import type { TelemetryEventPayload } from "./telemetry.js";

/** 手机远控只连接本机 workspace；remote_kind 保留历史事件字段形状，当前恒为空。 */
export type RemoteUsageWorkspaceKind = "local" | "remote";
export type RemoteUsageResult = "success" | "failure";
export type WebRemoteControlStartTelemetryResult = RemoteUsageResult | "cancelled";
export type WebRemoteControlPairKind = "initial" | "reconnect";
export type WebRemoteControlEntryKind = "home" | "task";
export type RemoteUsageErrorCategory =
  | "auth"
  | "connect"
  | "deploy"
  | "host_start"
  | "attach"
  | "relay"
  | "unknown";

function buildResultDetail(
  result: WebRemoteControlStartTelemetryResult,
  errorCategory?: RemoteUsageErrorCategory,
): Record<string, string> {
  return {
    result,
    error_category: result === "failure" ? (errorCategory ?? "unknown") : "",
  };
}

function buildWebRemoteControlEvent(
  elementName: string,
  eventType: "result" | "view",
  eventExtraDetail: Record<string, string>,
): TelemetryEventPayload {
  return {
    elementName,
    eventRegion: "web_remote_control",
    eventType,
    eventExtraDetail,
  };
}

export function buildWebRemoteControlEntryViewTelemetry(input: {
  workspaceKind: RemoteUsageWorkspaceKind;
}): TelemetryEventPayload {
  return buildWebRemoteControlEvent("web_remote_control_entry_view", "view", {
    workspace_kind: input.workspaceKind,
    remote_kind: "",
  });
}

export function buildWebRemoteControlStartResultTelemetry(input: {
  result: WebRemoteControlStartTelemetryResult;
  workspaceKind: RemoteUsageWorkspaceKind;
  errorCategory?: RemoteUsageErrorCategory;
}): TelemetryEventPayload {
  return buildWebRemoteControlEvent("web_remote_control_start_result", "result", {
    ...buildResultDetail(input.result, input.errorCategory),
    workspace_kind: input.workspaceKind,
    remote_kind: "",
  });
}

export function buildWebRemoteControlPairResultTelemetry(input: {
  result: RemoteUsageResult;
  pairKind: WebRemoteControlPairKind;
  workspaceKind: RemoteUsageWorkspaceKind;
  errorCategory?: RemoteUsageErrorCategory;
}): TelemetryEventPayload {
  return buildWebRemoteControlEvent("web_remote_control_pair_result", "result", {
    ...buildResultDetail(input.result, input.errorCategory),
    pair_kind: input.pairKind,
    workspace_kind: input.workspaceKind,
    remote_kind: "",
  });
}

export function buildWebRemoteControlBridgeResultTelemetry(input: {
  result: RemoteUsageResult;
  workspaceKind: RemoteUsageWorkspaceKind;
  entryKind: WebRemoteControlEntryKind;
  errorCategory?: RemoteUsageErrorCategory;
}): TelemetryEventPayload {
  return buildWebRemoteControlEvent("web_remote_control_bridge_result", "result", {
    ...buildResultDetail(input.result, input.errorCategory),
    workspace_kind: input.workspaceKind,
    remote_kind: "",
    entry_kind: input.entryKind,
  });
}

function readErrorSearchText(error: unknown): string {
  if (typeof error === "string") {
    return error.toLowerCase();
  }
  if (typeof error !== "object" || error === null) {
    return "";
  }
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const message = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  return `${code} ${message}`.toLowerCase();
}

/** 原始错误只在本地参与匹配，返回值固定为低基数枚举，禁止把错误消息带入埋点。 */
export function classifyRemoteUsageError(error: unknown): RemoteUsageErrorCategory {
  const value = readErrorSearchText(error);
  if (/(auth|password|credential|token|permission|denied|unauthor)/.test(value)) {
    return "auth";
  }
  if (/(deploy|download|install|asset|checksum)/.test(value)) {
    return "deploy";
  }
  if (/(host_start|host start|spawn|process.*(?:exit|start)|host.*(?:exit|start))/.test(value)) {
    return "host_start";
  }
  if (
    /(attach|desktop_host_missing|workspace.*(?:identity|missing|mismatch)|remote_session)/.test(
      value,
    )
  ) {
    return "attach";
  }
  if (/(relay|websocket|web socket|pair|device.*(?:kicked|not.found))/.test(value)) {
    return "relay";
  }
  if (/(connect|network|socket|ssh|wsl|docker|server|timeout|timedout|econn)/.test(value)) {
    return "connect";
  }
  return "unknown";
}
