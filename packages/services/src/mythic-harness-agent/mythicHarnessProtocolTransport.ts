import type { Event, IDisposable } from "@mythic-harness/rpc";
import type { MythicHarnessProtocolMessage } from "@mythic-harness/shared";

export type MythicHarnessProtocolTransportKind = "stdio" | "websocket" | "memory";

export interface MythicHarnessProtocolTransportClosedEvent {
  code?: number | null;
  signal?: NodeJS.Signals | null;
  reason?: string;
}

export interface MythicHarnessProtocolTransport extends IDisposable {
  readonly kind: MythicHarnessProtocolTransportKind;
  readonly onMessage: Event<MythicHarnessProtocolMessage>;
  readonly onClose: Event<MythicHarnessProtocolTransportClosedEvent>;
  send(message: MythicHarnessProtocolMessage): Promise<void>;
  disposeAndWait?(options?: { deadlineAtMs?: number }): Promise<void>;
}
