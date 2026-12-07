import type { EditorInfo } from "@mythic-harness/shared";
import { sortInstalledEditorsForOpenWith } from "@/lib/openWithEditors.js";

export type WorkspaceEditorSelectionKind = "preferred" | "fallback" | "empty" | "explicit";

export interface WorkspaceEditorSelectionState {
  availableEditors: EditorInfo[];
  selectedEditor: EditorInfo | null;
  selectionKind: Exclude<WorkspaceEditorSelectionKind, "explicit">;
}

export function resolveWorkspaceFileManagerEditor(
  _availableEditors: EditorInfo[],
): EditorInfo | null {
  return null;
}

export function resolveWorkspaceEditorSelection({
  installedEditors,
  selectedEditorId,
}: {
  installedEditors: EditorInfo[];
  selectedEditorId: string | null;
}): WorkspaceEditorSelectionState {
  const availableEditors = sortInstalledEditorsForOpenWith(installedEditors);
  const preferredEditor =
    selectedEditorId === null
      ? null
      : availableEditors.find((editor) => editor.id === selectedEditorId) ?? null;
  const fallbackEditor = availableEditors[0] ?? null;

  if (preferredEditor) {
    return {
      availableEditors,
      selectedEditor: preferredEditor,
      selectionKind: "preferred",
    };
  }

  return {
    availableEditors,
    selectedEditor: fallbackEditor,
    selectionKind: fallbackEditor ? "fallback" : "empty",
  };
}

export function shouldPersistWorkspaceEditorSelection(
  selectionKind: WorkspaceEditorSelectionKind,
): boolean {
  // SSH 工作区可能因为过滤本地 App 自动 fallback 到 VS Code。
  // 这种 fallback 不是用户显式选择，不能覆盖本地工作区继续使用的全局编辑器偏好。
  return selectionKind === "explicit";
}
