import { randomUUID } from "node:crypto";
import { posix, win32 } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import type { ProjectMigrationContext } from "#src/project-storage/contract.js";
import {
  ensureHost,
  hostForWorkspace,
  initializeLegacyTaskIdentity,
  OWNERSHIP_DECIDED,
  uniqueRootProject,
} from "#src/project-storage/legacy-tasks.js";
import { addProjectSchema, tableExists } from "#src/project-storage/schema.js";

function rootName(path: string): string {
  return (path.includes("\\") ? win32 : posix).basename(path) || path;
}

function createProject(
  db: DatabaseSync,
  hostId: string,
  name: string,
  roots: string[],
  overridden: boolean,
  now: number,
): string {
  let uniqueName = name || "新项目";
  for (
    let suffix = 2;
    db
      .prepare("SELECT 1 FROM projects WHERE host_id=? AND name=? AND deleted=0")
      .get(hostId, uniqueName);
    suffix++
  )
    uniqueName = `${name} (${suffix})`;
  const id = randomUUID();
  db.prepare(`INSERT INTO projects(project_id,host_id,name,name_overridden,position,created_at,updated_at)
    VALUES(?,?,?,?,(SELECT count(*) FROM projects WHERE host_id=?),?,?)`).run(
    id,
    hostId,
    uniqueName,
    overridden ? 1 : 0,
    hostId,
    now,
    now,
  );
  const insertRoot = db.prepare(
    "INSERT INTO project_roots(project_id,root_path,position,is_primary) VALUES(?,?,?,?)",
  );
  roots.forEach((root, index) => insertRoot.run(id, root, index, index === 0 ? 1 : 0));
  return id;
}

export function migrateProjects(db: DatabaseSync, context: ProjectMigrationContext): void {
  const now = (context.now ?? Date.now)();
  addProjectSchema(db);
  ensureHost(db, "local", context.hostId);
  initializeLegacyTaskIdentity(db, false, context.hostId);
  const settings = context.settings;
  const workspaces = new Map<string, { path: string; hostId: string }>();
  const conversations = new Set<string>();
  // 项目入口只取旧设置里的活动目录；历史任务目录不代表用户仍保留该工作区。
  const lastActive = settings?.lastActiveWorkspace;
  if (lastActive?.workspacePath) {
    if (lastActive.workspacePurpose === "conversation") {
      conversations.add(lastActive.workspacePath);
    } else {
      workspaces.set(lastActive.workspacePath, {
        path: lastActive.workspacePath,
        hostId: context.hostId ?? "local",
      });
    }
  }
  for (const [key, workspace] of workspaces) {
    const projectId = createProject(
      db,
      workspace.hostId,
      rootName(workspace.path),
      [workspace.path],
      false,
      now,
    );
    if (tableExists(db, "tasks"))
      db.prepare("UPDATE tasks SET project_id=? WHERE workspace_key=?").run(projectId, key);
  }
  // 分组与项目独立；升级只按 workspace 建项目，不能再改写分组成员的项目归属。
  if (tableExists(db, "tasks")) {
    for (const row of db
      .prepare("SELECT workspace_key,task_id,host_id,root_path FROM tasks WHERE project_id IS NULL")
      .all() as { workspace_key: string; task_id: string; host_id: string; root_path: string }[]) {
      db.prepare("UPDATE tasks SET project_id=? WHERE workspace_key=? AND task_id=?").run(
        uniqueRootProject(db, row.host_id, row.root_path),
        row.workspace_key,
        row.task_id,
      );
    }
    db.exec(`UPDATE tasks SET handoff_pending=handoff_pending | ${OWNERSHIP_DECIDED}`);
    const duplicate = db
      .prepare(
        "SELECT host_id,task_id,count(*) AS count FROM tasks GROUP BY host_id,task_id HAVING count(*)>1 LIMIT 1",
      )
      .get();
    db.exec(
      `CREATE ${duplicate ? "" : "UNIQUE "}INDEX IF NOT EXISTS idx_tasks_host_task ON tasks(host_id,task_id)`,
    );
    if (duplicate) context.warn?.("历史 task ID 存在冲突，host/task 索引暂用非唯一索引", duplicate);
  }
  for (const table of ["automations", "off_peak_tasks"]) {
    if (!tableExists(db, table)) continue;
    for (const row of db
      .prepare(`SELECT DISTINCT workspace_key,workspace_path FROM ${table}`)
      .all() as {
      workspace_key: string;
      workspace_path: string;
    }[]) {
      const hostId = context.hostId ?? hostForWorkspace(row.workspace_key).hostId;
      db.prepare(
        `UPDATE ${table} SET host_id=?,project_id=?,additional_directories='[]' WHERE workspace_key=?`,
      ).run(hostId, uniqueRootProject(db, hostId, row.workspace_path), row.workspace_key);
    }
  }
}
