// 远程工作区与 SSH 队列已下线；正式 E2E 集合只剩本地平台/资源专项的逐文件准入。
const dedicatedFormalSpecs = [
  // Python 缺真实资源，Mach-O 改写缺 macOS 与中文空格 HOME。
  "conversation-session/conversation-session-preinstalled-tools-python-resource.test.ts",
  "conversation-session/conversation-session-preinstalled-tools-rewrite.test.ts",
];

export const MANUAL_REVIEW_SPEC_GLOB = "./test/e2e/**/manual-review/**/*.test.ts";

/** 默认正式集合的环境准入：专项仅接受逐文件定向运行。 */
export function isFormalSpecAdmittedByEnvironment(spec) {
  const normalized = spec.replaceAll("\\", "/");
  // 场景 glob 会递归命中候选；分片展开为显式文件前必须排除，不能把目录迁移当作转正。
  if (normalized.includes("/manual-review/")) return false;
  return !dedicatedFormalSpecs.some((candidate) =>
    normalized.endsWith(`/test/e2e/${candidate}`),
  );
}

export function resolveEnvironmentGatedFormalSpecExcludes({ targeted }) {
  if (targeted) return [];
  return dedicatedFormalSpecs.map((spec) => `./test/e2e/${spec}`);
}

/** 目录 glob 是批量回归；只有逐个指定文件才覆盖环境门禁并按缺配置报错。 */
export function isExplicitE2ESpecSelection(specs) {
  return specs.length > 0 && specs.every((spec) => !/[*?[{]/u.test(spec));
}
