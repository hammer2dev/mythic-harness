import { useCallback } from "react";
import { toast } from "@/components/ui/toast.js";
import { usePlatform } from "@/hooks/usePlatform.js";
import { useMythicHarnessIntl } from "@/i18n/IntlProvider.js";
import { getContainingDirectoryPath } from "@/lib/path.js";
import { logger } from "@/logger.js";
import { getSystemFileLocatorEditorId } from "@/workspace-file-tree/helpers.js";

interface FileContextActionOptions {
  canOpenLocalFileManager?: boolean;
  isRemoteWorkspace?: boolean;
  openFailedMessage?: string;
}

interface FileContextActionTarget {
  path: string;
  relativePath?: string;
  deleted?: boolean;
  kind?: "file" | "directory";
}

function resolveFileManagerOpenPath(target: FileContextActionTarget): string {
  if (target.kind === "directory") {
    return target.path;
  }

  // 交互语义：审查面板里的“在文件管理器中打开”用于回到文件所在目录，
  // 不能把文件路径直接交给系统，否则部分平台会打开默认应用而不是文件夹。
  return getContainingDirectoryPath(target.path) ?? target.path;
}

export function useFileContextActions(options: FileContextActionOptions = {}) {
  const platform = usePlatform();
  const { intl } = useMythicHarnessIntl();
  const canOpenLocalFileManager = Boolean(options.canOpenLocalFileManager);
  const openFailedMessage =
    options.openFailedMessage ?? intl.formatMessage({ id: "appHeader.openInFileManagerFailed" });

  const canRevealInFileManager = useCallback(
    (target: FileContextActionTarget) =>
      canOpenLocalFileManager && !target.deleted,
    [canOpenLocalFileManager],
  );

  const copyPathText = useCallback(async (path: string) => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      logger.warn("[FileContextActions] 复制文件路径失败", {
        path,
        error: "clipboard-unavailable",
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(path);
      logger.info("[FileContextActions] 文件路径已复制", { path });
    } catch (error) {
      logger.warn("[FileContextActions] 复制文件路径失败", {
        path,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }, []);
  const copyPath = useCallback(
    (target: FileContextActionTarget) => copyPathText(target.path),
    [copyPathText],
  );
  const copyAbsolutePath = copyPath;
  const copyRelativePath = useCallback(
    (target: FileContextActionTarget) => copyPathText(target.relativePath ?? target.path),
    [copyPathText],
  );

  const revealInFileManager = useCallback(
    async (target: FileContextActionTarget) => {
      if (!canRevealInFileManager(target)) {
        return;
      }

      const openPath = resolveFileManagerOpenPath(target);
      const result = await platform.openInFileManager(openPath);
      if (result.success) {
        return;
      }
      logger.warn("[FileContextActions] 在文件管理器中显示条目失败", {
        path: target.path,
        openPath,
        error: result.error ?? "unknown-error",
      });
      toast(openFailedMessage);
    },
    [canRevealInFileManager, openFailedMessage, platform],
  );

  // 打开下拉的定位项要“直达文件”：macOS Finder / Windows 资源管理器打开所在目录并选中该文件。
  // 复用 openInEditor 的 finder / explorer 分支（本机走 shell.showItemInFolder，WSL 走 UNC + /select），
  // 不新增 IPC；没有系统定位能力的平台或定位失败时，回退到只打开所在目录。
  const revealFileInFileManager = useCallback(
    async (target: FileContextActionTarget) => {
      if (!canRevealInFileManager(target)) {
        return;
      }
      const locatorId = getSystemFileLocatorEditorId();
      if (!locatorId || target.kind === "directory") {
        await revealInFileManager(target);
        return;
      }
      const result = await platform.openInEditor(locatorId, target.path, {
        pathKind: "file",
      });
      if (result.success) {
        return;
      }
      logger.warn("[FileContextActions] 定位并选中文件失败，回退到打开所在目录", {
        path: target.path,
        locatorId,
        error: result.error ?? "unknown-error",
      });
      await revealInFileManager(target);
    },
    [canRevealInFileManager, platform, revealInFileManager],
  );

  return {
    canRevealInFileManager,
    copyAbsolutePath,
    copyPath,
    copyRelativePath,
    revealFileInFileManager,
    revealInFileManager,
  };
}
