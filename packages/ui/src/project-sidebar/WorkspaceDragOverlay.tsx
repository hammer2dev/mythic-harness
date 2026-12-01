import { Folder } from "lucide-react";
import type { WorkspaceTabState } from "@/store/tabStore.js";

export function WorkspaceDragOverlay({
  tab,
  width,
}: {
  tab: WorkspaceTabState;
  width: number | null;
  sourceDisplayName?: string;
}) {
  return (
    <div
      data-testid="workspace-drag-overlay"
      className="pointer-events-none flex cursor-grabbing items-center rounded-lg border border-border bg-background text-ui-base text-foreground shadow-lg h-8 px-2.5 gap-2 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0"
      style={width ? { width } : undefined}
    >
      <Folder className="size-3.5 shrink-0 text-foreground-subtle" />
      <span className="min-w-0 flex-1 truncate px-1">{tab.label}</span>
    </div>
  );
}
