import { memo } from "react";
import { cn } from "@/components/lib/utils.js";
import { WORKSPACE_PAGE_TOP_PADDING_CLASSNAME } from "@/settings/SettingsPageParts.js";
import type { ProjectSidebarProps } from "@/project-sidebar/contract.js";
import { NewTaskButtonGroup } from "@/NewTaskButtonGroup.js";
import { NavPrimarySlot } from "@/extension-slots/index.js";
import { WorkspaceSecondaryNavigationTitle } from "./WorkspacePrimaryNavigation.js";

/** 顶部导航只展示 Shell 的选中状态，路由仍由 Shell 唯一持有。 */
// 展开偏好会更新侧栏父组件；导航按原 props 和稳定命令隔离，避免无关菜单跟随渲染。
export const ProjectSidebarNavigation = memo(function ProjectSidebarNavigation({
  props,
  onCreate,
}: {
  props: Pick<
    ProjectSidebarProps,
    | "onOpenAutomations"
    | "automationsActive"
    | "onOpenPluginStore"
    | "pluginStoreActive"
    | "navPrimarySlot"
    | "workspacePath"
  >;
  onCreate(): void;
}) {
  return (
    <div
      data-testid="sidebar-primary-navigation"
      className={cn("flex flex-col gap-1 px-2 pb-3", WORKSPACE_PAGE_TOP_PADDING_CLASSNAME)}
    >
      <WorkspaceSecondaryNavigationTitle active="chat" className="px-2.5 pb-1" />
      <NewTaskButtonGroup onCreateTask={onCreate} />
      {props.navPrimarySlot ? (
        <NavPrimarySlot workspacePath={props.workspacePath} {...props.navPrimarySlot} />
      ) : null}
    </div>
  );
});
