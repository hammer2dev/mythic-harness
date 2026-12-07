import { ComposerSubmissionPendingContext } from "@/project-sidebar/ComposerSubmissionPendingContext.js";
import { ProjectIdentityHoverCard } from "@/project-sidebar/ProjectIdentityHoverCard.js";
import type { ReactNode } from "react";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button.js";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.js";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group.js";
import {
  ChevronDownIcon,
  FolderPlus,
  MessageCircle,
  Plus,
  SearchIcon,
  X,
} from "lucide-react";
import { useMythicHarnessIntl } from "@/i18n/IntlProvider.js";
import { cn } from "@/components/lib/utils.js";
import { logger } from "@/logger.js";
import { TID_COMPOSER_WORK_OUTSIDE_PROJECT, TID_COMPOSER_WORKSPACE_TRIGGER } from "@mythic-harness/shared/test-ids";
import { runUserAction, runUserActionAsync } from "@/lib/userActionTelemetry.js";

import type { ProjectSidebarProps } from "@/project-sidebar/contract.js";
import { ControlHintTooltip } from "@/ControlHintTooltip.js";
import { ProjectEditor } from "@/project-sidebar/ProjectEditor.js";
import { ProjectCreation } from "@/project-sidebar/ProjectCreation.js";
import { ProjectFolderIcon } from "@/project-sidebar/ProjectFolderIcon.js";
import { projectKey } from "@/project-sidebar/view.js";
import { useProjectSelectionDirectory } from "@/project-sidebar/ProjectDirectoryProvider.js";
import { useMythicHarnessSessionStore } from "@/store/mythicHarnessSessionStore.js";

export function ProjectComposerMenu({
  workspacePath,
  allowConversationWorkspaceSelection = true,
  allowConversationWorkspaceDetach = allowConversationWorkspaceSelection,
  onCreateTask,
  onSelectConversationWorkspace,
  containerClassName,
  triggerClassName,
  triggerIndicator,
  showEditProject = false,
  children,
}: {
  workspacePath: string;
  allowConversationWorkspaceSelection?: boolean;
  /** 是否显示项目 chip 的快捷脱离按钮；默认跟随非项目工作区选择能力。 */
  allowConversationWorkspaceDetach?: boolean;
  onCreateTask: ProjectSidebarProps["onCreateTask"];
  onSelectConversationWorkspace: () => void | Promise<void>;
  /** 调用方局部调整 workspace chip 外层视觉，不改变普通会话默认样式。 */
  containerClassName?: string;
  /** 调用方局部调整 workspace trigger 视觉，不改变普通会话默认样式。 */
  triggerClassName?: string;
  /** 调用方局部替换尾部 indicator；普通会话继续使用默认 Lucide chevron。 */
  triggerIndicator?: ReactNode;
  /** 聊天头部启用当前项目编辑，其他项目选择器保持原有入口。 */
  showEditProject?: boolean;
  /** 分支等控件位于项目选择器与编辑按钮之间。 */
  children?: ReactNode;
}) {
  const { intl } = useMythicHarnessIntl();
  const [workspaceSearchQuery, setWorkspaceSearchQuery] = useState("");
  const { allProjects, projects, availability, error, service, refresh } =
    useProjectSelectionDirectory();
  const workspaceKey = workspacePath;
  const projectId = useMythicHarnessSessionStore((state) => state.workspaces[workspaceKey]?.draftProjectId);
  const activeTaskId = useMythicHarnessSessionStore(
    (state) => state.workspaces[workspaceKey]?.activeTaskId,
  );
  const createProjectTask: ProjectSidebarProps["onCreateTask"] = (request) =>
    onCreateTask(
      typeof request === "object"
        ? {
            ...request,
            taskGroupId: !activeTaskId
              ? useMythicHarnessSessionStore.getState().getWorkspaceState(workspacePath, undefined)
                  .draftTaskGroupId
              : null,
          }
        : request,
    );
  const draftVersion = useMythicHarnessSessionStore(
    (state) => state.workspaces[workspaceKey]?.draftFocusVersion,
  );
  // 草稿重建和聊天切换都会使旧返回意图失效，即使后来又回到同一路径也不能复活旧操作。
  const chatKey = JSON.stringify([workspaceKey, activeTaskId, projectId, draftVersion]);
  const currentChat = useRef({ key: chatKey });
  if (currentChat.current.key !== chatKey) currentChat.current = { key: chatKey };
  const chat = currentChat.current;
  const mounted = useRef(true);
  const operation = useRef(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const setSubmissionPending = useContext(ComposerSubmissionPendingContext);
  const [pending, setPending] = useState(false);
  const [restoredChat, setRestoredChat] = useState<typeof chat | null>(null);
  useEffect(() => {
    setSubmissionPending?.(pending);
    return () => setSubmissionPending?.(false);
  }, [pending, chatKey, setSubmissionPending]);
  useEffect(() => {
    setPending(false);
  }, [chatKey]);
  const cancelSelection = () => {
    setRestoredChat(chat);
    operation.current++;
    setPending(false);
    setSubmissionPending?.(false);
    setReturnFocus((version) => version + 1);
  };
  const [creating, setCreating] = useState(false);
  const [editingChat, setEditingChat] = useState<typeof chat | null>(null);
  const [returnFocus, setReturnFocus] = useState(0);
  useEffect(() => {
    if (returnFocus) {
      trigger.current?.focus();
      logger.debug("[ProjectComposerMenu] 返回聊天焦点", {
        restored: document.activeElement === trigger.current,
        inert: Boolean(trigger.current?.closest("[inert]")),
      });
    }
  }, [returnFocus]);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // 原因：目录可以属于多个项目，tab/cwd 不能决定归属；只读草稿的项目身份。
  const currentProject = projects.find((project) => project.id === projectId);
  const canEditProject =
    showEditProject &&
    currentProject &&
    !currentProject.legacySingleRoot &&
    (availability.get(projectKey(currentProject))?.online ?? true) &&
    Boolean(service);
  const isConversationWorkspace = !currentProject;
  const canDetachProject =
    allowConversationWorkspaceSelection && allowConversationWorkspaceDetach && !isConversationWorkspace;
  const visibleProjects = useMemo(() => {
    const query = workspaceSearchQuery.trim().toLowerCase();
    return projects.filter((project) =>
      [project.name, ...project.roots.map((root) => root.rootPath)].some((text) =>
        text.toLowerCase().includes(query),
      ),
    );
  }, [projects, workspaceSearchQuery]);
  const currentWorkspaceTitle =
    currentProject?.name ?? intl.formatMessage({ id: "chat.empty.selectProject" });
  const currentWorkspaceIconClassName = cn(
    "size-4 text-foreground-subtle transition-opacity",
    canDetachProject &&
      "group-hover/workspace-chip:opacity-0 group-focus-within/workspace-chip:opacity-0",
  );

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          data-testid={TID_COMPOSER_WORKSPACE_TRIGGER}
          variant="ghost"
          size="sm"
          className={cn(
            "group/workspace-chip relative h-7 max-w-[15rem] justify-start gap-1.5 rounded-lg px-2 text-foreground",
            containerClassName,
            triggerClassName,
          )}
        >
          <ProjectFolderIcon
            rootCount={currentProject?.roots.length ?? 0}
            className={currentWorkspaceIconClassName}
          />
          <span className="min-w-0 truncate text-ui-base">{currentWorkspaceTitle}</span>
          {triggerIndicator ?? (
            <span data-testid="composer-project-menu-indicator" className="shrink-0">
              <ChevronDownIcon className="size-3.5 text-foreground-subtlest" />
            </span>
          )}
          {canDetachProject ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={intl.formatMessage({ id: "chat.empty.workOutsideProject" })}
              className="absolute inset-y-0.5 right-6 left-0.5 hidden items-center justify-center rounded-md bg-surface-hover text-foreground-subtle group-hover/workspace-chip:flex group-focus-within/workspace-chip:flex"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                void onSelectConversationWorkspace();
              }}
            >
              <X className="size-3.5" />
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        data-testid="composer-project-menu"
        align="start"
        className="w-80 p-0 [app-region:no-drag]"
      >
        <div className="p-1" onKeyDown={(event) => event.stopPropagation()}>
          <InputGroup>
            <input
              data-testid="composer-project-search"
              value={workspaceSearchQuery}
              placeholder={intl.formatMessage({ id: "chat.empty.workspaceSearchPlaceholder" })}
              onChange={(event) => setWorkspaceSearchQuery(event.target.value)}
              className="w-full text-ui-base/relaxed text-foreground outline-hidden placeholder:text-foreground-subtlest disabled:cursor-not-allowed disabled:opacity-50"
            />
            <InputGroupAddon>
              <SearchIcon className="size-4 shrink-0 text-foreground-subtlest" />
            </InputGroupAddon>
          </InputGroup>
        </div>
        <div className="flex min-h-0 flex-col p-1">
          {error ? (
            <div role="alert" className="px-2 py-2 text-ui-base text-destructive">
              {error}
            </div>
          ) : null}
          <div className="min-h-0 max-h-60 overflow-y-auto">
            {visibleProjects.map((project) => {
              const state = availability.get(projectKey(project));
              const disabled = state?.online === false;
              return (
                <ProjectIdentityHoverCard
                  key={projectKey(project)}
                  title={project.name}
                  paths={project.roots.map((root) => root.rootPath)}
                  anchorToMenu
                  contentClassName="z-[60]"
                >
                  <span className="block min-w-0">
                    <DropdownMenuCheckboxItem
                      data-project-id={project.id}
                      data-project-host={project.hostId}
                      data-project-name={project.name}
                      checked={currentProject === project}
                      disabled={disabled}
                      onSelect={() => {
                        logger.info("[ProjectComposerMenu] 选择项目", {
                          projectId: project.id,
                          hostId: project.hostId,
                        });
                        runUserAction({
                          input: {
                            featureId: "workspace.project_binding",
                            action: isConversationWorkspace ? "attach" : "switch",
                            trigger: "menu",
                            workspaceKind: "local",
                          },
                          operation: () => createProjectTask({ projectId: project.id }),
                          completed: { resultSource: "local_commit" },
                          failureStage: "project_switch",
                        });
                      }}
                    >
                      <ProjectFolderIcon
                        rootCount={project.roots.length}
                        className="size-4 text-foreground-subtle"
                      />
                      <span className="min-w-0 flex-1 truncate">{project.name}</span>
                      {disabled ? (
                        <span className="text-ui-xs text-foreground-subtlest">
                          {intl.formatMessage({ id: "project.offline" })}
                        </span>
                      ) : null}
                    </DropdownMenuCheckboxItem>
                  </span>
                </ProjectIdentityHoverCard>
              );
            })}
            {visibleProjects.length === 0 && !error ? (
              <div className="px-2 py-2 text-ui-base text-foreground-subtlest">
                {intl.formatMessage({ id: "chat.empty.workspaceSearchEmpty" })}
              </div>
            ) : null}
          </div>

          <div className="shrink-0">
            <DropdownMenuSeparator />
            {/* 项目创建依赖共享服务，不能受本机原生打开文件夹的能力开关限制。 */}
            <DropdownMenuItem
              data-testid="composer-create-project"
              disabled={!service}
              onSelect={() => setCreating(true)}
            >
              <FolderPlus className="size-4 text-foreground-subtle" />
              <span>{intl.formatMessage({ id: "project.create" })}</span>
            </DropdownMenuItem>
            {allowConversationWorkspaceSelection ? (
              <DropdownMenuCheckboxItem
                data-testid={TID_COMPOSER_WORK_OUTSIDE_PROJECT}
                checked={isConversationWorkspace}
                onSelect={() =>
                  void runUserActionAsync({
                    input: {
                      featureId: "workspace.project_binding",
                      action: "work_outside_project",
                      trigger: "menu",
                    },
                    operation: () => Promise.resolve(onSelectConversationWorkspace()),
                    completed: { resultSource: "optimistic_projection" },
                    failureStage: "project_detach",
                  })
                }
              >
                <MessageCircle className="size-4 text-foreground-subtle" />
                <span>{intl.formatMessage({ id: "chat.empty.workOutsideProject" })}</span>
              </DropdownMenuCheckboxItem>
            ) : null}
          </div>
        </div>
      </DropdownMenuContent>
      {restoredChat === chat ? (
        <span
          role="status"
          data-testid="chat-restored-target"
          className="max-w-full break-words px-2 text-ui-sm text-foreground-subtle"
        >
          {intl.formatMessage(
            { id: "chat.remoteFolder.restored" },
            {
              device: intl.formatMessage({ id: "project.thisComputer" }),
              project:
                currentProject?.name ?? intl.formatMessage({ id: "chat.empty.workOutsideProject" }),
            },
          )}
        </span>
      ) : null}
      {creating && service ? (
        <ProjectCreation
          workspacePath={workspacePath}
          onCreateTask={createProjectTask}
          projects={allProjects}
          service={service}
          onClose={() => setCreating(false)}
          onSaved={refresh}
        />
      ) : null}
    </DropdownMenu>
  );
  return (
    <>
      {menu}
      {children}
      {canEditProject ? (
        <ControlHintTooltip title={intl.formatMessage({ id: "project.edit" })}>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="rounded-full text-foreground-subtle"
            aria-label={intl.formatMessage({ id: "project.edit" })}
            data-testid="composer-edit-project"
            onClick={() => setEditingChat(chat)}
          >
            <Plus className="size-4" />
          </Button>
        </ControlHintTooltip>
      ) : null}
      {/* 项目身份沿用菜单；聊天切换使旧编辑器失效，避免同 cwd 的项目被误编辑。 */}
      {editingChat === chat && canEditProject && currentProject && service ? (
        <ProjectEditor
          key={projectKey(currentProject)}
          project={currentProject}
          projects={allProjects}
          service={service}
          onClose={() => setEditingChat(null)}
          onSaved={refresh}
          onDeleted={refresh}
        />
      ) : null}
    </>
  );
}
