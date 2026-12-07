import type { ComposerInitialConfig } from "@/store/mythicHarnessSessionStoreTypes.js";
import type { ModelSelection } from "@mythic-harness/shared/model-selection";
import type { ModelSelectionView } from "@mythic-harness/services";
import { readComposerRecent, resolveDraftInitialModelSelection } from "@/lib/composerRecent.js";
import {
  readV4ComposerDraft,
  V4_DRAFT_SCOPE_ROOT,
  type V4ComposerDraft,
  type ComposerScope,
  resolveComposerScope,
  readComposerWorkspaceScope,
} from "@/v4/composer/composerDraftStore.js";

/**
 * 普通新任务与首次分享导入共用初始化；保留 Recent 原意图，由公共 View 解析有效选择。
 * recentModelSelection 只在模型取自 Recent 时返回，供草稿模型迁移识别来源。
 */
export function initializeNewTaskDraft(
  draft: V4ComposerDraft,
  workspacePath: string,
  _unused: string | undefined,
  view: ModelSelectionView,
  scope?: ComposerScope,
): { draft: V4ComposerDraft; recentModelSelection?: ModelSelection } {
  const recent = readComposerRecent(workspacePath, undefined, undefined, scope);
  return {
    draft: {
      ...draft,
      mode: recent?.mode === "plan" ? "build" : (recent?.mode ?? "build"),
      planEnabled: false,
      modelSelection:
        recent?.modelSelection ??
        resolveDraftInitialModelSelection(view, null).selection ??
        undefined,
    },
    ...(recent?.modelSelection ? { recentModelSelection: recent.modelSelection } : {}),
  };
}

/** 首次导入由导航动作显式传参；复用历史或已有文字草稿不覆盖。 */
export function resolveImportedComposerConfig(
  result: {
    workspacePath: string;
    sessionId: string;
    reused: boolean;
  },
  clientNamespace = "desktop",
): ComposerInitialConfig | undefined {
  const { workspacePath, sessionId, reused } = result;
  if (reused || readV4ComposerDraft(workspacePath, undefined, sessionId)) return undefined;
  const scope =
    readComposerWorkspaceScope(workspacePath, undefined, clientNamespace) ??
    resolveComposerScope(null, undefined, clientNamespace);
  const root = readV4ComposerDraft(workspacePath, undefined, V4_DRAFT_SCOPE_ROOT, scope);
  return root?.mode
    ? {
        mode: root.mode,
        planEnabled: root.planEnabled ?? false,
        modelSelection: root.modelSelection,
      }
    : {};
}
