import type { WindowHostAttachmentScope } from "@mythic-harness/shared";

/** 群控制复用已验证 attachment；本地 attachment 直接使用 RPC 参数。 */
export function bindBotGroupTaskScope<T extends object>(
  params: T,
  _scope: WindowHostAttachmentScope,
): T {
  return params;
}
