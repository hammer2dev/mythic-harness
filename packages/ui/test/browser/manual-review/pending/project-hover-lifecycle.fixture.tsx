import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ProjectSidebarNode } from "@/project-sidebar/ProjectSidebarNode.js";
import { ProjectComposerMenu } from "@/project-sidebar/ProjectComposerMenu.js";
import type { VirtualProject } from "@/project-sidebar/contract.js";
import { MythicHarnessIntlProvider } from "@/i18n/IntlProvider.js";
import { TooltipProvider } from "@/components/ui/tooltip.js";
import "@/styles.css";

const query = new URLSearchParams(location.search);
const theme = query.get("theme") ?? "light";
const locale = query.get("locale") === "en-US" ? "en-US" : "zh-CN";
document.documentElement.className = `${theme} theme-zai-${theme}`;

const projects: VirtualProject[] = ["alpha", "beta", "gamma"].map((id, position) => ({
  id,
  hostId: "local",
  name: `Project ${id}`,
  roots: [{ rootPath: `/work/${id}`, position: 0, isPrimary: true }],
  deleted: false,
  pinned: false,
  nameOverridden: true,
  position,
  createdAt: 1,
  updatedAt: 1,
}));
const noop = () => {};
const refresh = async () => {};
Object.assign(window, {
  projectHoverDirectory: {
    projects,
    allProjects: projects,
    availability: new Map(),
    error: null,
    refresh,
  },
});

function Fixture() {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selectedProject, setSelectedProject] = useState<string>();
  return (
    <main
      className="min-h-screen bg-background p-4 text-foreground"
      data-selected-project={selectedProject}
    >
      <section className="w-64 max-w-full bg-sidebar" aria-label="Projects">
        {projects.map((project) => (
          <ProjectSidebarNode
            key={project.id}
            project={project}
            expanded={expanded[project.id] ?? false}
            onExpandedChange={(_, value) =>
              setExpanded((current) => ({ ...current, [project.id]: value }))
            }
            tasks={[]}
            onEdit={noop}
            onViewFiles={refresh}
            onCreateTask={noop}
            onSelect={noop}
            refresh={refresh}
          />
        ))}
      </section>
      <div className="mt-6">
        <ProjectComposerMenu
          workspacePath="/work/alpha"
          onCreateTask={(request) => {
            if (request && typeof request === "object" && request.projectId)
              setSelectedProject(request.projectId);
          }}
          onSelectConversationWorkspace={noop}
        />
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <MythicHarnessIntlProvider initialLocale={locale}>
    <TooltipProvider>
      <Fixture />
    </TooltipProvider>
  </MythicHarnessIntlProvider>,
);
