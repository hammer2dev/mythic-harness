import type { EditorInfo } from "@mythic-harness/shared";
import {
  ChevronDownIcon,
  CopyIcon,
  ExternalLinkIcon,
  FolderOpenIcon,
  PanelRightIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  type ReactElement,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button.js";
import { toast } from "@/components/ui/toast.js";
import type { MessageFileLinkTarget } from "@/components/ai-elements/message.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.js";
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu.js";
import {
  DefaultFileApplicationLabel,
  FileApplicationChoices,
  FileSaveAsMenuItem,
  useFileApplications,
} from "@/file-menu/index.js";
import { usePlatform } from "@/hooks/usePlatform.js";
import { useFileContextActions } from "@/hooks/useFileContextActions.js";
import { useMythicHarnessIntl } from "@/i18n/IntlProvider.js";
import type { CodeViewerSource } from "@/lib/codeViewer.js";
import { getFileManagerLabel } from "@/workspace-file-tree/helpers.js";
import { getWorkspaceFileRelativePath } from "@/workspace-file-tree/model.js";
import { logger } from "@/logger.js";

// 导出类型供共用时间线以 import type 引用（构建期擦除，不把 open-with 子树带进公开页 bundle）。
export type OpenSplitButtonTarget =
  | {
      type: "website";
      url: string;
      localPath?: string;
      /** 卡片背后的本机文件（localhost 预览也可能有），只用于在文件管理器中定位，不参与打开。 */
      sourcePath?: string;
      workspacePath?: string;
    }
  | {
      type: "file";
      path: string;
      title: string;
      label: string;
      previewSource?: CodeViewerSource;
    };

interface OpenSplitButtonProps {
  target: OpenSplitButtonTarget;
  onOpenBrowserUrl?: (url: string) => void;
  onOpenFileLink?: (target: MessageFileLinkTarget) => void;
  onOpenCodeViewer?: (source: CodeViewerSource) => void;
  hideOpenWithMenu?: boolean;
  openDefaultOnPrimary?: boolean;
  /** 预览专属的显示选项，追加在统一文件动作之后，不复制文件操作。 */
  viewMenuItems?: ReactNode;
  stopPropagation?: boolean;
  /** 整张卡片复用按钮的操作与状态，右键和下拉不会维护两套动作。 */
  renderCard?: (
    button: ReactNode,
    /** 卡片主体整卡点击复用主按钮的预览动作与可用状态。 */
    actions: { handlePreview: () => void; canPreview: boolean },
  ) => ReactElement;
}

export function OpenSplitButton({
  target,
  onOpenBrowserUrl,
  onOpenFileLink,
  onOpenCodeViewer,
  hideOpenWithMenu = false,
  openDefaultOnPrimary = false,
  viewMenuItems,
  stopPropagation = false,
  renderCard,
}: OpenSplitButtonProps) {
  const { intl } = useMythicHarnessIntl();
  const platform = usePlatform();

  const previewSource = target.type === "file" ? target.previewSource : undefined;
  const fileActions = useFileContextActions({
    canOpenLocalFileManager: Boolean(platform.canOpenLocalFiles),
  });
  const filePath = target.type === "file" ? target.path : target.localPath;
  const workspacePath =
    target.type === "file" ? previewSource?.workspacePath : target.workspacePath;
  const canOpenNative = Boolean(platform.canOpenLocalFiles);
  // 只有落在本机（或 WSL）的文件产物能定位到所在目录：文件卡用自身路径，file:// HTML 用 localPath，
  // localhost 预览只有映射到本轮写出的本机 HTML 时才带 sourcePath；纯网址没有文件可找。
  const revealPath = target.type === "file" ? target.path : (target.localPath ?? target.sourcePath);
  const canReveal = Boolean(
    revealPath && fileActions.canRevealInFileManager({ path: revealPath }),
  );
  const fileManagerLabel = getFileManagerLabel(intl);
  const handleReveal = () => {
    // macOS / Windows 定位并选中文件；无系统定位能力时 hook 内部回退为打开所在目录。
    if (revealPath) void fileActions.revealFileInFileManager({ path: revealPath, kind: "file" });
  };
  const fileApplications = useFileApplications(
    target.type === "file"
      ? { path: target.path, pathKind: "file"}
      : null,
    false,
  );
  const defaultApplication = fileApplications.defaultApplication;
  const defaultApplicationTitle = intl.formatMessage(
    {
      id: defaultApplication ? "fileActions.openInApplication" : "chat.previewCards.openDefaultApp",
    },
    defaultApplication ? { application: defaultApplication.name } : undefined,
  );
  useEffect(() => {
    if (openDefaultOnPrimary && canOpenNative) void fileApplications.load();
  }, [openDefaultOnPrimary, canOpenNative, fileApplications.load]);
  const sortedEditors: Array<EditorInfo & { isDefault?: boolean }> = useMemo(
    () => fileApplications.apps.map((app) => ({ ...app, iconDataUrl: app.iconDataUrl ?? "" })),
    [fileApplications.apps],
  );
  const canPreview = openDefaultOnPrimary
    ? Boolean(canOpenNative || sortedEditors.length)
    : target.type === "website"
      ? Boolean(onOpenBrowserUrl)
      : Boolean(onOpenFileLink || onOpenCodeViewer);
  useEffect(() => {
  }, [
    filePath,
    workspacePath,
    previewSource?.workspaceAttachmentSessionId,
  ]);

  const stopEventPropagation = (event: { stopPropagation: () => void }) => {
    if (stopPropagation) {
      event.stopPropagation();
    }
  };

  const loadEditors = useCallback(async () => {
    if (target.type !== "file") return;
    await fileApplications.load();
  }, [target, fileApplications.load]);

  const handlePreview = () => {
    if (openDefaultOnPrimary) {
      if (canOpenNative) handleOpenDefault();
      else if (sortedEditors[0]) handleOpenInEditor(sortedEditors[0]);
      return;
    }
    if (target.type === "website") {
      onOpenBrowserUrl?.(target.url);
      return;
    }

    if (onOpenCodeViewer) {
      onOpenCodeViewer(
        target.previewSource ?? {
          type: "file",
          title: target.title,
          path: target.path,
        },
      );
      return;
    }

    onOpenFileLink?.({
      path: target.path,
      label: target.label,
      pathKind: "file",
      workspacePath: target.previewSource?.workspacePath,
      workspaceAttachmentSessionId: target.previewSource?.workspaceAttachmentSessionId,
    });
  };

  const handleOpenInEditor = (editor: EditorInfo) => {
    if (target.type !== "file") {
      return;
    }

    void fileApplications.open({ ...editor, isDefault: false });
  };

  const handleOpenExternal = () => {
    if (target.type !== "website" || !target.localPath || !platform.openExternalFile) {
      platform.openExternal(target.type === "website" ? target.url : target.path);
      return;
    }

    const localPath = target.localPath;
    const reportFailure = (error: unknown) => {
      logger.warn("[OpenSplitButton] 浏览器打开本地文件失败", {
        path: localPath,
        error: error instanceof Error ? error.message : String(error),
      });
      toast(intl.formatMessage({ id: "chat.previewCards.openExternalFailed" }));
    };
    void platform
      .openExternalFile(localPath)
      .then((result) => {
        if (!result.success) reportFailure(result.error ?? "unknown-error");
      })
      .catch(reportFailure);
  };

  const handleOpenDefault = () => {
    void fileApplications.openDefault();
  };

  // 卡片右键和 Open 下拉共用应用查询与保存动作。
  const renderContextActions = () => {
    const Item = ContextMenuItem;
    const Separator = ContextMenuSeparator;
    return (
      <>
        <Item disabled={!canPreview} onSelect={handlePreview}>
          <PanelRightIcon className="size-4" />
          {intl.formatMessage({
            id: "chat.previewCards.previewInSidePane",
          })}
        </Item>
        {target.type === "website" ? (
          <Item onSelect={handleOpenExternal}>
            <ExternalLinkIcon className="size-4" />
            {intl.formatMessage({ id: "common.open" })}
          </Item>
        ) : (
          <>
            {platform.canOpenLocalFiles && (
              <FileApplicationChoices
                variant="context"
                applications={sortedEditors}
                loading={fileApplications.loading}
                onOpenDefault={
                  canOpenNative && platform.openExternalFile ? handleOpenDefault : undefined
                }
                onSelect={handleOpenInEditor}
              />
            )}
          </>
        )}
        {target.type === "file" && (
          <FileSaveAsMenuItem
            variant="context"
            path={target.path}
            workspacePath={workspacePath}
            workspaceAttachmentSessionId={previewSource?.workspaceAttachmentSessionId}
          />
        )}
        <Separator />
        {canReveal && (
          <Item onSelect={handleReveal}>
            <FolderOpenIcon className="size-4" />
            {fileManagerLabel}
          </Item>
        )}
        {target.type === "website" && (
          <Item onSelect={() => void fileActions.copyAbsolutePath({ path: target.url })}>
            <CopyIcon className="size-4" />
            {intl.formatMessage({ id: "chat.previewCards.copyLink" })}
          </Item>
        )}
        {filePath && (
          <>
            {workspacePath && (
              <Item
                onSelect={() =>
                  void fileActions.copyRelativePath({
                    path: filePath,
                    relativePath: getWorkspaceFileRelativePath(workspacePath, filePath),
                  })
                }
              >
                <CopyIcon className="size-4" />
                {intl.formatMessage({ id: "fileActions.copyRelativePath" })}
              </Item>
            )}
            <Item onSelect={() => void fileActions.copyAbsolutePath({ path: filePath })}>
              <CopyIcon className="size-4" />
              {intl.formatMessage({ id: "fileActions.copyAbsolutePath" })}
            </Item>
          </>
        )}
      </>
    );
  };

  const button = (
    <DropdownMenu onOpenChange={(open) => open && void loadEditors()}>
      <div
        className="flex h-7 shrink-0 items-center overflow-hidden rounded-lg border border-border bg-input transition-all hover:border-border-hover"
        onClick={stopEventPropagation}
        onPointerDown={stopEventPropagation}
      >
        <Button
          type="button"
          variant="ghost"
          size="default"
          className={`h-7 rounded-none border-0 gap-1 ${hideOpenWithMenu ? "px-2" : "pr-1.5"}`}
          disabled={!canPreview}
          title={openDefaultOnPrimary ? defaultApplicationTitle : undefined}
          aria-label={openDefaultOnPrimary ? defaultApplicationTitle : undefined}
          onClick={(event) => {
            stopEventPropagation(event);
            handlePreview();
          }}
        >
          {openDefaultOnPrimary ? (
            <DefaultFileApplicationLabel application={defaultApplication}>
              {intl.formatMessage({ id: "common.open" })}
            </DefaultFileApplicationLabel>
          ) : (
            intl.formatMessage({ id: "common.open" })
          )}
        </Button>
        {!hideOpenWithMenu && (
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-md"
              className="!w-5 rounded-none border-0 text-foreground-subtlest"
              aria-label={intl.formatMessage({ id: "appHeader.selectOpenApp" })}
              title={intl.formatMessage({ id: "appHeader.selectOpenApp" })}
              onClick={stopEventPropagation}
            >
              <ChevronDownIcon className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
        )}
      </div>
      {!hideOpenWithMenu && (
        <DropdownMenuContent
          align="end"
          side="top"
          className="w-64 max-w-[calc(100vw-1rem)]"
          onClick={stopEventPropagation}
        >
          <OpenSplitButtonDropdownActions
            target={target}
            sortedEditors={sortedEditors}
            loadingEditors={fileApplications.loading}
            canOpenWith={Boolean(
              platform.canOpenLocalFiles,
            )}
            handleOpenExternal={handleOpenExternal}
            handleOpenInEditor={handleOpenInEditor}
            handleOpenDefault={
              canOpenNative && platform.openExternalFile ? handleOpenDefault : undefined
            }
            reveal={canReveal ? { label: fileManagerLabel, onSelect: handleReveal } : undefined}
          />
          {viewMenuItems ? (
            <>
              <DropdownMenuSeparator />
              {viewMenuItems}
            </>
          ) : null}
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  );
  if (!renderCard) return button;
  return (
    <ContextMenu
      onOpenChange={(open) =>
        open &&
        platform.canOpenLocalFiles && void loadEditors()
      }
    >
      <ContextMenuTrigger asChild>
        {renderCard(button, { handlePreview, canPreview })}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-64 max-w-[calc(100vw-1rem)]">
        {renderContextActions()}
      </ContextMenuContent>
    </ContextMenu>
  );
}

// 下拉保持紧凑的平铺应用列表，保存副本与路径动作都可以直接发现。
function OpenSplitButtonDropdownActions({
  target,
  sortedEditors,
  loadingEditors,
  handleOpenExternal,
  handleOpenInEditor,
  handleOpenDefault,
  canOpenWith,
  reveal,
}: {
  target:
    | { type: "website" }
    | {
        type: "file";
        path: string;
        label: string;
        previewSource?: {
          workspacePath?: string;
          workspaceAttachmentSessionId?: string;
        };
      };
  sortedEditors: readonly (EditorInfo & { isDefault?: boolean })[];
  loadingEditors: boolean;
  handleOpenExternal: () => void;
  handleOpenInEditor: (editor: EditorInfo) => void;
  handleOpenDefault?: () => void;
  canOpenWith: boolean;
  reveal?: { label: string; onSelect: () => void };
}) {
  const { intl } = useMythicHarnessIntl();
  const fileActions = useFileContextActions();
  const revealItem = reveal ? (
    <DropdownMenuItem onSelect={reveal.onSelect}>
      <FolderOpenIcon className="size-4" />
      {reveal.label}
    </DropdownMenuItem>
  ) : null;
  return (
    <>
      {target.type === "website" ? (
        <>
          <DropdownMenuItem onSelect={handleOpenExternal}>
            <ExternalLinkIcon className="size-4" />
            <span>
              {intl.formatMessage({
                id: "chat.previewCards.openExternal",
              })}
            </span>
          </DropdownMenuItem>
          {revealItem}
        </>
      ) : (
        <>
          {(handleOpenDefault || canOpenWith) && (
            <FileApplicationChoices
              applications={sortedEditors}
              loading={loadingEditors}
              onOpenDefault={handleOpenDefault}
              onSelect={handleOpenInEditor}
            />
          )}
          {(handleOpenDefault || canOpenWith) && <DropdownMenuSeparator />}
          {revealItem}
          <FileSaveAsMenuItem path={target.path} {...target.previewSource} />
          <DropdownMenuItem
            onSelect={() => void fileActions.copyAbsolutePath({ path: target.path })}
          >
            <CopyIcon className="size-4" />
            {intl.formatMessage({ id: "fileActions.copyAbsolutePath" })}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() =>
              void fileActions.copyRelativePath({
                path: target.path,
                relativePath: target.previewSource?.workspacePath
                  ? getWorkspaceFileRelativePath(target.previewSource.workspacePath, target.path)
                  : target.label,
              })
            }
          >
            <CopyIcon className="size-4" />
            {intl.formatMessage({ id: "fileActions.copyRelativePath" })}
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}
