import { BufferReader, BufferWriter, deserialize, serialize, VSBuffer } from "@mythic-harness/rpc";
import { ServiceChannels } from "@mythic-harness/shared";

interface HandoffRpcProbe {
  ready: boolean;
  call(request: number[], prefixes: number[][]): Promise<number[]>;
  restore(): void;
}
declare global {
  interface Window {
    __remoteProjectHandoffRpc?: HandoffRpcProbe;
  }
}
let requestId = -9400;

/** 复用当前 Window Host 的 RPC 端口；并发移除模拟手机命令，不直接改 SQLite。 */
export async function installHandoffRpcProbe() {
  await browser.execute((channel) => {
    const original = MessagePort.prototype.postMessage;
    let port: MessagePort | undefined;
    const probe: HandoffRpcProbe = {
      ready: false,
      call(request, prefixes) {
        if (!port) throw new Error("Window Host port unavailable");
        const target = port;
        return new Promise((resolve) => {
          const receive = (event: MessageEvent) => {
            if (!(event.data instanceof Uint8Array)) return;
            if (
              !prefixes.some((prefix) => prefix.every((byte, index) => event.data[index] === byte))
            )
              return;
            target.removeEventListener("message", receive);
            resolve(Array.from(event.data));
          };
          target.addEventListener("message", receive);
          original.call(target, Uint8Array.from(request));
        });
      },
      restore() {
        MessagePort.prototype.postMessage = original;
        delete window.__remoteProjectHandoffRpc;
      },
    };
    MessagePort.prototype.postMessage = function (message: unknown, options?: unknown) {
      if (message instanceof Uint8Array && new TextDecoder().decode(message).includes(channel)) {
        // RPC 端口由平台回调的 this 提供，受控命令必须复用同一端口。
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        port = this;
        probe.ready = true;
      }
      Reflect.apply(original, this, options === undefined ? [message] : [message, options]);
    };
    window.__remoteProjectHandoffRpc = probe;
    window.dispatchEvent(new Event("focus"));
  }, ServiceChannels.Project);
  await browser.waitUntil(
    () => browser.execute(() => Boolean(window.__remoteProjectHandoffRpc?.ready)),
    {
      timeout: 30_000,
      timeoutMsg: "未捕获 Window Host 项目端口",
    },
  );
}
export async function callHandoffHost<T>(
  channel: string,
  command: string,
  args: unknown[] = [],
): Promise<T> {
  const id = requestId--;
  const writer = new BufferWriter();
  serialize(writer, [100, id, channel, command]);
  serialize(writer, args);
  const prefixes = [201, 202, 203].map((type) => {
    const prefix = new BufferWriter();
    serialize(prefix, [type, id]);
    return Array.from(prefix.buffer.buffer);
  });
  const response = await browser.execute(
    (request, prefixes) => window.__remoteProjectHandoffRpc!.call(request, prefixes),
    Array.from(writer.buffer.buffer),
    prefixes,
  );
  const reader = new BufferReader(VSBuffer.wrap(Uint8Array.from(response)));
  const header = deserialize(reader) as [number, number];
  const body = deserialize(reader);
  if (header[0] !== 201) throw new Error(typeof body === "string" ? body : body.message);
  return body as T;
}

export async function restoreHandoffProbes() {
  await browser.execute(() => window.__remoteProjectHandoffRpc?.restore());
}
