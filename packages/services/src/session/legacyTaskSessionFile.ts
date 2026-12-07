import type { MythicHarnessSessionFile, MythicHarnessTaskMeta } from "@mythic-harness/shared";
import { mythicHarnessSessionFileSchema, mythicHarnessTaskMetaSchema, mythicHarnessTaskModeSchema } from "@mythic-harness/shared";

export type LegacyTaskSessionFile = Omit<MythicHarnessSessionFile, "meta"> & {
  meta: Omit<MythicHarnessTaskMeta, "mode"> & { mode?: MythicHarnessTaskMeta["mode"] };
};

const legacyTaskSessionFileSchema = mythicHarnessSessionFileSchema.extend({
  // Claude 原生迁移会按清洗路径删除 meta.mode。
  // legacy snapshot 读取/写入仍要校验其它必需字段，但不能再强制把被过滤字段补回文件。
  meta: mythicHarnessTaskMetaSchema.extend({
    mode: mythicHarnessTaskModeSchema.optional(),
  }),
});

export function parseLegacyTaskSessionFile(input: unknown): LegacyTaskSessionFile {
  return legacyTaskSessionFileSchema.parse(input);
}

export function safeParseLegacyTaskSessionFile(input: unknown) {
  return legacyTaskSessionFileSchema.safeParse(input);
}
