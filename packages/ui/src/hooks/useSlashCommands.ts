/**
 * MythicHarness Agent Slash Commands 便捷 hook
 *
 * 返回当前 workspace 下 Agent 广播的可用 slash commands 列表。
 */
import { useMythicHarnessSessionStore, selectWorkspaceMythicHarnessState } from "../store/mythicHarnessSessionStore.js";

export function useSlashCommands(workspacePath: string, _unused?: string) {
  return useMythicHarnessSessionStore(
    (state) => selectWorkspaceMythicHarnessState(state, workspacePath, undefined).slashCommands,
  );
}
