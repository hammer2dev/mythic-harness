import { useCallback, useEffect, useRef } from "react";
import type { ProjectSidebarProps, ProjectTask, VirtualProject } from "@/project-sidebar/contract.js";
import { getPathLeaf } from "@/lib/path.js";

export function useProjectFileTree(props: ProjectSidebarProps) {
  const { onOpenFileManager, fileTreeOpenRequest } = props;
  const consumedRequest = useRef<ProjectSidebarProps["fileTreeOpenRequest"]>(null);
  useEffect(() => {
    const next = fileTreeOpenRequest;
    if (!next || consumedRequest.current === next || !onOpenFileManager) return;
    consumedRequest.current = next;
    onOpenFileManager(next.target);
  }, [fileTreeOpenRequest, onOpenFileManager]);
  const openFiles = useCallback(
    async (_project: VirtualProject, rootPath: string) => {
      onOpenFileManager?.({
        workspacePath: rootPath,
        workspaceName: getPathLeaf(rootPath) || rootPath,
      });
    },
    [onOpenFileManager],
  );

  const openTaskFiles = useCallback(
    async (task: ProjectTask) => {
      // worktree 任务的文件在它自己的 cwd 中，不在项目主目录（docs/git/worktree.md §3.7）。
      const filesPath = task.cwd ?? task.workspacePath;
      onOpenFileManager?.({
        workspacePath: filesPath,
        workspaceName: getPathLeaf(filesPath) || filesPath,
      });
    },
    [onOpenFileManager],
  );
  return { openFiles, openTaskFiles };
}
