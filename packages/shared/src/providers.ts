import { z } from "zod";

/**
 * MythicHarness agent 提供方的单一真源。
 *
 * 类型 MythicHarnessProvider、运行时 schema mythicHarnessProviderSchema 都从这里派生,
 * 避免各处内联 z.enum([...]) 副本随新增/删除 provider 漂移。
 * 本模块只依赖 zod(叶子),可被 validation / mythic-harness-protocol 等无环引用。
 */
export const MYTHIC_HARNESS_PROVIDERS = ["glm"] as const;

export const mythicHarnessProviderSchema = z.enum(MYTHIC_HARNESS_PROVIDERS);

export type MythicHarnessProvider = (typeof MYTHIC_HARNESS_PROVIDERS)[number];
