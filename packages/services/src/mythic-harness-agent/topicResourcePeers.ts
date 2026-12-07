import type { IChannel } from "@mythic-harness/rpc";
import { mythicHarnessTopicResourceRelayRequestSchema } from "@mythic-harness/shared";
import type { IMythicHarnessAgentService } from "./mythicHarnessAgent.js";
import { readTrustedMythicHarnessAgentV4Connection } from "./mythicHarnessAgentConnectionScope.js";

interface Peer {
  channel: IChannel;
  routes: Map<string, string>;
  closed: boolean;
}

/** 共用 Server 只维护已鉴权连接的资源返回路由，不保存任务或队列状态。 */
export function createTopicResourcePeers() {
  const owners = new Map<string, Peer>();
  const key = (session: string) => JSON.stringify([session]);
  return {
    getChannel(value: unknown): IChannel {
      const request = mythicHarnessTopicResourceRelayRequestSchema.parse(value);
      const peer = owners.get(key(request.attachmentSessionId));
      if (!peer || peer.closed) throw new Error("Topic resource source peer unavailable");
      return peer.channel;
    },
    attach(channel: IChannel) {
      const peer: Peer = { channel, routes: new Map(), closed: false };
      const bind = (value: unknown) => {
        // 断连后只停止登记；旧 facade 仍需通过 base 完成 unsubscribe/flow cleanup。
        if (peer.closed) return;
        // 公共参数不能声明来源；只有连接 facade 写入的可信 carrier 可以登记返回路由。
        if (!readTrustedMythicHarnessAgentV4Connection(value)) return;
        const request = value as Record<string, unknown>;
        if (request.attachmentSessionId === undefined) return;
        if (
          typeof request.attachmentSessionId !== "string" ||
          !request.attachmentSessionId
        )
          throw new Error("Topic resource remote identity unavailable");
        const route = key(request.attachmentSessionId);
        const owner = owners.get(route);
        if (owner && owner !== peer)
          throw new Error("Topic resource route belongs to another peer");
        const previous = peer.routes.get(request.attachmentSessionId);
        if (previous && previous !== route && owners.get(previous) === peer)
          owners.delete(previous);
        owners.set(route, peer);
        peer.routes.set(request.attachmentSessionId, route);
      };
      return {
        wrapAgent(base: IMythicHarnessAgentService): IMythicHarnessAgentService {
          return new Proxy(base, {
            get(target, property) {
              const value = Reflect.get(target, property, target);
              if (typeof value !== "function") return value;
              return (...args: unknown[]) => {
                bind(args[0]);
                return value.apply(target, args);
              };
            },
          });
        },
        dispose() {
          peer.closed = true;
          for (const route of peer.routes.values())
            if (owners.get(route) === peer) owners.delete(route);
          peer.routes.clear();
        },
      };
    },
  };
}
export type TopicResourcePeers = ReturnType<typeof createTopicResourcePeers>;
