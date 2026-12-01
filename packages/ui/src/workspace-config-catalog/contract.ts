import type { WorkspaceTabState } from "@/store/tabStore.js";
import type { VirtualProject } from "@zcode/services";
export type { IServiceAccessor } from "@zcode/services";
export type { VirtualProject };
/** 配置目录地址不是 tab/session；连接信息只能复用已存在的 attachment。 */
export type ConfigWorkspaceTarget = Pick<
  WorkspaceTabState,
  "workspacePath" | "label" | "availability"
> & { hostId?: string };
export type {
  ProjectCatalogPort as ConfigCatalogPort,
  ProjectCatalogSnapshot as ConfigCatalogSnapshot,
} from "@zcode/services";
