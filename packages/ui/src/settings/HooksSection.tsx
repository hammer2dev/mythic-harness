import {
  SettingsScopeDeviceProvider,
  SettingsScopeBlockedNotice,
  resolveSettingsScopeBlock,
  useSettingsScope,
  useSettingsScopeForm,
} from "@/settings-scope/index.js";
/* eslint-disable max-lines -- Hooks 页面聚合 Scope、插件投影、搜索与配置写入流程。 */
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import type { Hook, HookConfig, MythicHarnessInstalledPluginSummary, MythicHarnessPluginInfo } from "@mythic-harness/shared";
import type { IHooksService } from "@mythic-harness/services";
import { Button } from "@/components/ui/button.js";
import { toast } from "@/components/ui/toast.js";
import { useConfirmDialog } from "@/hooks/useConfirmDialog.js";
import { useConfigWorkspaceServicesResolution as useWorkspaceServicesResolution } from "@/workspace-config-catalog/index.js";
import { useMythicHarnessIntl } from "@/i18n/IntlProvider.js";
import { invalidateDeferredDraftSessionForRuntimeChange } from "@/lib/mythicHarnessDraftSkillInvalidation.js";
import { getHooksCacheKey, useHooksStore } from "@/store/hooksStore.js";
import { usePluginManagementStore } from "@/store/pluginManagementStore.js";
import { HookForm } from "./HookForm.js";
import { SettingsBreadcrumbReporter } from "@/settings/SettingsHeaderBreadcrumb.js";
import { SettingsSearchInput } from "@/settings/SettingsSearchInput.js";
import { SettingsResourceHeaderActions } from "@/settings/SettingsResourceHeaderActions.js";
import { getWorkspaceKey } from "@/lib/workspaceKey.js";
import { HooksList, type HookScope, type PluginHookRow } from "./HooksList.js";
import { useWorkspaceHookInlineTrust } from "./useWorkspaceHookInlineTrust.js";
import { PluginScopeMenu } from "@/settings/PluginScopeMenu.js";
import { PluginLoadingState, PluginSearchEmptyState } from "@/settings/PluginInstallEmptyState.js";
import {
  resolvePluginDisplayName,
  resolveUniquePluginListingByName,
} from "@/settings/pluginStoreListing.js";
import {
  shouldShowWorkspaceHookTrustNotice,
  WorkspaceHookTrustNotice,
} from "@/settings/WorkspaceHookTrustNotice.js";

interface HooksSectionProps {
  workspacePath?: string | null;
  /** 导航意图指定的范围（项目 page scope key）。 */
  initialScopeKey?: string;
  /** 从受管 worktree 任务「去审核」时的会话 cwd；只作用于 initialScopeKey 对应的项目。 */
  reviewWorkspacePath?: string;
}

function isEditableHook(hook: Hook): boolean {
  // workspace-hook-trust：运行时 discovery 会下发 editable 标志（工作区 Hook 在
  // runtime 侧不可直接改配置），优先尊重；本地 Settings 发现路径无该标志时回退旧规则。
  return hook.editable ?? (!hook.location || hook.location.source === "mythic-harness");
}

// workspace-hook-trust：editable=false 且 source=mythic-harness 的行是「上游/祖先 mythic-harness.json
// 里的只读工作区 Hook」。它们不是外部格式兼容导入源，塞进 Legacy 会让 Import 按钮
// 必然失败（importHook 拒绝 source=mythic-harness），也违反「只读但可逐条 Trust」的约定。
// 这类行应留在 Installed 分组，由信任状态门控 Switch，走行内 Trust 流程。
export function isReadOnlyMythicHarnessHook(hook: Hook): boolean {
  return hook.editable === false && (hook.location?.source ?? "mythic-harness") === "mythic-harness";
}

function isInCompatibilitySection(hook: Hook): boolean {
  return !isEditableHook(hook) && !isReadOnlyMythicHarnessHook(hook);
}

/** 项目 Scope 使用所选目录。用户 Scope 通过本机锚点调用用户配置接口。 */
export function resolveHookScopeTarget(
  selectedWorkspace: { workspacePath: string } | undefined,
  userTarget: { workspacePath: string } | null | undefined,
): { workspacePath: string | null | undefined } {
  return selectedWorkspace
    ? {
        workspacePath: selectedWorkspace.workspacePath,
      }
    : { workspacePath: userTarget?.workspacePath };
}

export function buildPluginHookRows(
  plugins: readonly Pick<MythicHarnessPluginInfo, "enabled" | "hookDetails" | "id" | "name">[],
  installedPlugins: readonly Pick<MythicHarnessInstalledPluginSummary, "id" | "scope">[],
  scopeMetadataKnown: boolean,
): PluginHookRow[] {
  const scopeByPluginId = new Map(
    installedPlugins.map((plugin) => [plugin.id, plugin.scope] as const),
  );
  return plugins.flatMap((plugin) =>
    (plugin.hookDetails ?? []).map((detail) => ({
      detail,
      pluginEnabled: plugin.enabled,
      pluginId: plugin.id,
      pluginName: plugin.name,
      // overview 降级时 installedPlugins=[] 表示 scope 未知，不能伪造成 User。
      pluginScope: scopeMetadataKnown ? scopeByPluginId.get(plugin.id) : undefined,
    })),
  );
}

export function filterPluginHooksByScope(
  pluginHooks: readonly PluginHookRow[],
  scope: HookScope,
): PluginHookRow[] {
  const expectedScope = scope === "project" ? "workspace" : "user";
  // 未知 scope 在两个 Tab 都保留并由列表标记，避免降级时隐藏真实存在的插件 Hook。
  return pluginHooks.filter(
    (hook) => hook.pluginScope === undefined || hook.pluginScope === expectedScope,
  );
}

export function HooksSection({
  workspacePath,
  initialScopeKey,
  reviewWorkspacePath,
}: HooksSectionProps) {
  const { intl, locale } = useMythicHarnessIntl();
  const confirmDialog = useConfirmDialog();
  const hooksState = useHooksStore();
  const plugins = usePluginManagementStore((state) => state.plugins);
  const availablePlugins = usePluginManagementStore((state) => state.availablePlugins);
  const installedPlugins = usePluginManagementStore((state) => state.installedPlugins);
  const marketplaceAvailabilityKnown = usePluginManagementStore(
    (state) => state.marketplaceAvailabilityKnown,
  );
  const pluginsLoading = usePluginManagementStore((state) => state.loading);
  const pluginsError = usePluginManagementStore((state) => state.error);
  const initializePlugins = usePluginManagementStore((state) => state.initialize);
  const [query, setQuery] = useState("");
  // 审核事件可以更新列表里的信任操作。范围只由导航意图和用户选择决定。
  const scope = useSettingsScope({ workspacePath, initialScopeKey });
  // 表单状态由 settings-scope 统一承载（hook 为 null 表示新建）。
  const { form, openForm, closeForm } = useSettingsScopeForm<{ hook: Hook | null }>();
  const editingHook = form?.hook ?? null;
  const selectedScopeKey = scope.selectedScopeKey;
  const setSelectedScopeKey = scope.setSelectedScopeKey;
  // ZP-20261110-06：worktree 任务的 Hook 声明来自会话 cwd，Settings 曾只按项目目录发现，
  // 「去审核」后看到的是源仓库的声明（已信任），worktree 中待审核的那条无法信任。
  // 这里只保存本次导航带来的 cwd；用户手动切换范围即丢弃，回到按项目目录发现。
  const [worktreeReview, setWorktreeReview] = useState(() =>
    initialScopeKey && reviewWorkspacePath
      ? { scopeKey: initialScopeKey, workspacePath: reviewWorkspacePath }
      : null,
  );
  const handleScopeKeyChange = useCallback(
    (scopeKey: string) => {
      setWorktreeReview(null);
      setSelectedScopeKey(scopeKey);
    },
    [setSelectedScopeKey],
  );
  const workspaceTabs = scope.deviceTargets;
  const deferredQuery = useDeferredValue(query);
  const selectedWorkspace =
    scope.resolution.status === "ready" && scope.resolution.kind === "workspace"
      ? scope.resolution.target
      : undefined;
  const userScope = scope.user.status === "ready" ? scope.user : null;
  const scopeBlocked = resolveSettingsScopeBlock(scope, !selectedWorkspace);
  const activeScope: HookScope = selectedWorkspace ? "project" : "user";
  const { workspacePath: targetWorkspacePath } = resolveHookScopeTarget(
    selectedWorkspace,
    userScope?.target,
  );
  const targetWorkspaceKey = targetWorkspacePath ? getWorkspaceKey(targetWorkspacePath) : null;
  // 按 worktree 发现时 identity 固定为项目 key：Runtime 的 admission、review request 与 Settings 行
  // 都用项目 key（D23），Trust identity 由服务层按发现路径经 resolver 归一到源仓库。
  const worktreeDiscoveryPath =
    selectedWorkspace && targetWorkspaceKey && worktreeReview?.scopeKey === selectedScopeKey
      ? worktreeReview.workspacePath
      : undefined;
  // CR-01：store 读写共用发现路径，审核模式下的配置写入会落到 worktree 的 config.json。
  // 审核模式只允许信任；改配置须手动切换范围，回到按项目目录读写。
  const reviewOnly = Boolean(worktreeDiscoveryPath);
  const hooksTarget = worktreeDiscoveryPath
    ? { workspacePath: worktreeDiscoveryPath }
    : { workspacePath: targetWorkspacePath };
  const cacheAuthorityKey = selectedWorkspace ? undefined : userScope?.cacheAuthorityKey;
  const resolvedTargetServices = useWorkspaceServicesResolution(
    targetWorkspacePath,
    null,
    undefined,
    null,
    {
      unscopedServices: selectedWorkspace ? undefined : userScope?.unscopedServices,
      forceUnscoped: !selectedWorkspace,
    },
  );
  // 设备离线或远端 attachment 未就绪时暂停全部 RPC（fail-closed），不借用其他 Host 的服务。
  const targetServiceResolution = scopeBlocked
    ? { ...resolvedTargetServices, rpcReady: false }
    : resolvedTargetServices;
  // Scope 切到另一个远程 workspace 后，路径已切换但 hooks/plugin 服务仍来自
  // 当前激活 workspace。这里让服务 host 与 target 身份同源，等待连接时不发送越界 RPC。
  const { hooksService: targetHooksService, pluginManagementService } =
    targetServiceResolution.services;
  const hooksService = useMemo<IHooksService>(() => {
    if (activeScope !== "user") return targetHooksService;
    // Bug 原因：User scope 需要一个路径作 RPC 锚点（本机项目或设备 home），但该路径不是 project。
    // 强制 user-only 合同，避免把锚点误当 workspace 并覆盖其 .mythic-harness/config.json。
    return {
      loadHooks: (params) => targetHooksService.loadHooks({ ...params, scope: "user" }),
      saveHooks: (params) => targetHooksService.saveHooks({ ...params, scope: "user" }),
      ...(targetHooksService.grantWorkspaceHookTrust
        ? {
            grantWorkspaceHookTrust:
              targetHooksService.grantWorkspaceHookTrust.bind(targetHooksService),
          }
        : {}),
    };
  }, [activeScope, targetHooksService]);
  // 信任操作使用当前选中项目的服务和审核绑定。
  const { trustActionAvailable, trustingHookId, trustHook } = useWorkspaceHookInlineTrust({
    workspacePath: targetWorkspacePath,
    authorityKey: cacheAuthorityKey,
    scope: activeScope,
    hooksService: targetServiceResolution.rpcReady ? hooksService : undefined,
    rpcReady: targetServiceResolution.rpcReady,
    ...(worktreeDiscoveryPath
      ? {
          hooksTarget: {
            workspacePath: worktreeDiscoveryPath,
          },
        }
      : {}),
  });

  const editableHooks = useMemo(
    () =>
      hooksState.hooks
        .filter(
          (hook) =>
            (isEditableHook(hook) || isReadOnlyMythicHarnessHook(hook)) &&
            (hook.location?.scope ?? "user") === activeScope,
        )
        .map((hook) => (reviewOnly ? { ...hook, editable: false } : hook)),
    [activeScope, hooksState.hooks, reviewOnly],
  );
  const compatibilityHooks = useMemo(
    () =>
      // 兼容行不参与 Trust 审核，其「导入」也是配置写入，审核模式下不展示。
      reviewOnly
        ? []
        : hooksState.hooks.filter(
            (hook) =>
              isInCompatibilitySection(hook) && (hook.location?.scope ?? "user") === activeScope,
          ),
    [activeScope, hooksState.hooks, reviewOnly],
  );
  const pluginHooks = useMemo(
    () => buildPluginHookRows(plugins, installedPlugins, marketplaceAvailabilityKnown),
    [installedPlugins, marketplaceAvailabilityKnown, plugins],
  );
  const pluginListingById = useMemo(
    () => new Map(availablePlugins.map((plugin) => [plugin.id, plugin.listing])),
    [availablePlugins],
  );
  const scopedPluginHooks = useMemo(
    () =>
      filterPluginHooksByScope(pluginHooks, activeScope).map((hook) => ({
        ...hook,
        pluginIconItem: {
          name: hook.pluginName,
          listing: pluginListingById.get(hook.pluginId),
        },
      })),
    [activeScope, pluginHooks, pluginListingById],
  );
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const filteredEditableHooks = useMemo(
    () => editableHooks.filter((hook) => hookMatchesQuery(hook, normalizedQuery)),
    [editableHooks, normalizedQuery],
  );
  const filteredCompatibilityHooks = useMemo(
    () => compatibilityHooks.filter((hook) => hookMatchesQuery(hook, normalizedQuery)),
    [compatibilityHooks, normalizedQuery],
  );
  const filteredPluginHooks = useMemo(
    () =>
      scopedPluginHooks.filter((hook) =>
        [
          hook.pluginName,
          hook.detail.event,
          hook.detail.type,
          hook.detail.matcher,
          hook.detail.command,
          hook.detail.sourcePath,
        ].some((value) => value?.toLowerCase().includes(normalizedQuery)),
      ),
    [normalizedQuery, scopedPluginHooks],
  );

  useEffect(() => {
    if (!targetServiceResolution.rpcReady) return;
    void hooksState.initialize(
      hooksTarget.workspacePath ?? undefined,
      hooksService,
      cacheAuthorityKey,
      activeScope,
    );
  }, [
    activeScope,
    hooksService,
    cacheAuthorityKey,
    hooksState.initialize,
    hooksTarget.workspacePath,
    targetServiceResolution.rpcReady,
  ]);

  useEffect(() => {
    if (!targetWorkspacePath || !targetServiceResolution.rpcReady) return;
    void initializePlugins({
      workspacePath: targetWorkspacePath,
      authorityKey: cacheAuthorityKey,
      pluginService: pluginManagementService,
    });
  }, [
    initializePlugins,
    cacheAuthorityKey,
    pluginManagementService,
    targetServiceResolution.rpcReady,
    targetWorkspacePath,
  ]);

  const handleRefresh = useCallback(async () => {
    if (!targetServiceResolution.rpcReady) return;
    await Promise.all([
      hooksState.initialize(
        hooksTarget.workspacePath ?? undefined,
        hooksService,
        cacheAuthorityKey,
        activeScope,
      ),
      targetWorkspacePath
        ? initializePlugins({
            workspacePath: targetWorkspacePath,
            authorityKey: cacheAuthorityKey,
            pluginService: pluginManagementService,
          })
        : Promise.resolve(),
    ]);
  }, [
    activeScope,
    hooksService,
    cacheAuthorityKey,
    hooksState.initialize,
    hooksTarget.workspacePath,
    initializePlugins,
    pluginManagementService,
    targetServiceResolution.rpcReady,
    targetWorkspacePath,
  ]);

  const invalidateDraft = useCallback(
    async (reason: string) => {
      await invalidateDeferredDraftSessionForRuntimeChange({
        logScope: "hooks",
        reason,
        workspacePath: targetWorkspacePath,
      });
    },
    [targetWorkspacePath],
  );

  const handleSaveHook = useCallback(
    async (config: HookConfig) => {
      try {
        if (editingHook) {
          await hooksState.updateHook(editingHook.id, config, hooksService);
          await invalidateDraft("hook-updated");
        } else {
          await hooksState.addHook(config, hooksService);
          await invalidateDraft("hook-added");
        }
        closeForm();
      } catch (error) {
        toast(error instanceof Error ? error.message : String(error));
      }
    },
    [
      closeForm,
      editingHook,
      hooksService,
      hooksState.addHook,
      hooksState.updateHook,
      invalidateDraft,
    ],
  );
  const handleCreateHook = useCallback(() => {
    openForm({ hook: null });
  }, [openForm]);

  const handleDelete = useCallback(
    async (hook: Hook) => {
      const confirmed = await confirmDialog({
        confirmVariant: "destructive",
        title: intl.formatMessage({ id: "settings.hooks.delete" }),
        description: intl.formatMessage(
          { id: "settings.hooks.deleteDescription" },
          { event: hook.event },
        ),
        confirmLabel: intl.formatMessage({ id: "common.delete" }),
      });
      if (!confirmed) return;
      try {
        await hooksState.deleteHook(hook.id, hooksService);
        await invalidateDraft("hook-deleted");
        closeForm();
      } catch (error) {
        toast(error instanceof Error ? error.message : String(error));
      }
    },
    [closeForm, confirmDialog, hooksService, hooksState.deleteHook, intl, invalidateDraft],
  );

  const handleToggle = useCallback(
    async (hook: Hook, enabled: boolean) => {
      try {
        await hooksState.toggleHook(hook.id, enabled, hooksService);
        await invalidateDraft(enabled ? "hook-enabled" : "hook-disabled");
      } catch (error) {
        toast(error instanceof Error ? error.message : String(error));
      }
    },
    [hooksService, hooksState.toggleHook, invalidateDraft],
  );

  const handleImport = useCallback(
    async (hook: Hook) => {
      try {
        await hooksState.importHook(hook.id, hooksService);
        await invalidateDraft("hook-imported");
        toast(intl.formatMessage({ id: "settings.hooks.imported" }));
      } catch (error) {
        toast(error instanceof Error ? error.message : String(error));
      }
    },
    [hooksService, hooksState.importHook, intl, invalidateDraft],
  );

  if (form && targetServiceResolution.rpcReady) {
    return (
      <>
        <SettingsBreadcrumbReporter
          items={[
            {
              label: editingHook?.event ?? intl.formatMessage({ id: "settings.hooks.add" }),
            },
          ]}
          onSectionSelect={closeForm}
        />
        <SettingsScopeDeviceProvider
          device={scope.device}
          userAvailable={scope.user.status !== "unavailable"}
        >
          <HookForm
            hook={editingHook ?? undefined}
            workspaceAvailable={Boolean(targetWorkspacePath)}
            defaultStorageLevel={activeScope}
            selectedScopeKey={selectedScopeKey}
            workspaceTabs={workspaceTabs}
            onScopeKeyChange={handleScopeKeyChange}
            onSave={handleSaveHook}
            onDelete={editingHook ? handleDelete : undefined}
            onCancel={closeForm}
            isEditing={Boolean(editingHook)}
          />
        </SettingsScopeDeviceProvider>
      </>
    );
  }

  const loading = hooksState.loading || pluginsLoading;
  const error = hooksState.error || pluginsError;
  const visibleCount =
    filteredEditableHooks.length + filteredCompatibilityHooks.length + filteredPluginHooks.length;
  const totalCount = editableHooks.length + compatibilityHooks.length + scopedPluginHooks.length;
  const hasSearchResultEmpty = Boolean(normalizedQuery) && visibleCount === 0;
  const showWorkspaceHookTrustNotice = shouldShowWorkspaceHookTrustNotice({
    hooks: editableHooks,
    loadedWorkspaceKey: hooksState.loadedWorkspaceKey,
    rpcReady: targetServiceResolution.rpcReady,
    // 与 hooksStore 同一 key 规则：按 worktree 发现时 key 含发现路径。
    targetWorkspaceKey: hooksTarget.workspacePath
      ? getHooksCacheKey(hooksTarget.workspacePath, cacheAuthorityKey, activeScope)
      : null,
  });
  return (
    <div className="space-y-6" data-testid="hooks-settings-section">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <PluginScopeMenu
            align="start"
            groups={scope.groups}
            selectedScopeKey={selectedScopeKey}
            selectedDevice={scope.device}
            onScopeKeyChange={handleScopeKeyChange}
          />
          <div className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />
          <div
            data-independent-capability-count="true"
            className="flex h-7 items-center gap-1 px-3 text-ui-base font-medium text-foreground"
          >
            <span>{intl.formatMessage({ id: "settings.hooks.title" })}</span>
            <span className="text-ui-sm text-foreground-subtle">{visibleCount}</span>
          </div>
        </div>
        <SettingsSearchInput
          containerClassName="w-full sm:ml-auto sm:w-64"
          clearLabel={intl.formatMessage({ id: "settings.search.clear" })}
          value={query}
          onClear={() => setQuery("")}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={intl.formatMessage({
            id: "settings.hooks.searchPlaceholder",
          })}
        />
      </div>

      {showWorkspaceHookTrustNotice ? (
        <WorkspaceHookTrustNotice
          hooks={editableHooks}
          worktreeSourcePath={
            worktreeDiscoveryPath ? (targetWorkspacePath ?? undefined) : undefined
          }
        />
      ) : null}

      {targetServiceResolution.rpcReady && error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-ui-base text-destructive">
          {error}
        </div>
      ) : null}

      {scopeBlocked ? (
        <SettingsScopeBlockedNotice state={scopeBlocked} />
      ) : !targetServiceResolution.rpcReady ? (
        <PluginLoadingState label={intl.formatMessage({ id: "common.connecting" })} />
      ) : loading && totalCount === 0 ? (
        <PluginLoadingState label={intl.formatMessage({ id: "common.loading" })} />
      ) : hasSearchResultEmpty ? (
        <PluginSearchEmptyState label={intl.formatMessage({ id: "settings.hooks.searchEmpty" })} />
      ) : (
        <HooksList
          compatibilityHooks={filteredCompatibilityHooks}
          editableHooks={filteredEditableHooks}
          operatingHookId={hooksState.operatingHookId}
          pluginHooks={filteredPluginHooks}
          searchActive={Boolean(normalizedQuery)}
          installedEmptyTitle={intl.formatMessage({
            id: "settings.plugin.hooks.emptyInstalledTitle",
          })}
          installedEmptyDescription={intl.formatMessage({
            id: "settings.plugin.hooks.emptyInstalledDescription",
          })}
          installedEmptyActions={
            reviewOnly ? null : (
              <Button type="button" variant="default" size="lg" onClick={handleCreateHook}>
                <Plus data-icon="inline-start" aria-hidden="true" />
                {intl.formatMessage({ id: "settings.hooks.add" })}
              </Button>
            )
          }
          installedAction={
            <SettingsResourceHeaderActions
              onRefresh={() => void handleRefresh()}
              onNew={reviewOnly ? undefined : handleCreateHook}
              newActionId="settings.hooks.add"
            />
          }
          formatPluginName={(name, pluginId) =>
            resolvePluginDisplayName(
              {
                id: pluginId,
                name,
                listing:
                  (pluginId ? pluginListingById.get(pluginId) : undefined) ??
                  resolveUniquePluginListingByName(availablePlugins, name),
              },
              locale,
            )
          }
          onEdit={(target) => openForm({ hook: target })}
          onImport={handleImport}
          onTrust={trustHook}
          trustActionAvailable={trustActionAvailable}
          trustingHookId={trustingHookId}
          onToggle={handleToggle}
        />
      )}
    </div>
  );
}

function hookMatchesQuery(hook: Hook, normalizedQuery: string): boolean {
  if (!normalizedQuery) {
    return true;
  }
  return [
    hook.event,
    hook.type,
    hook.matcher,
    hook.command,
    ...(hook.args ?? []),
    hook.location?.directoryPath,
  ].some((value) => value?.toLowerCase().includes(normalizedQuery));
}
