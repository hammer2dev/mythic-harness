import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { TID_TASK_ARCHIVE, testId } from "@mythic-harness/shared/test-ids";
import { clickTestIdByDom, waitForWorkspaceApp, DEFAULT_WORKSPACE } from "#e2e/helpers/desktop-app";
import {
  SAVED_PROJECT_NAMES,
  SAVED_TASK_STATES,
  CURRENT_IMPORTED_TASK_ID,
} from "#e2e/helpers/project-upgrade-order-fixture";

describe("已保存的本地项目与导入会话", () => {
  it("VP28：保留现行本地项目顺序及未分类会话，刷新后仍可见", async function () {
    this.timeout(90_000);
    await waitForWorkspaceApp(DEFAULT_WORKSPACE, 45_000);
    const readNames = () =>
      browser.execute(() =>
        [...document.querySelectorAll('[data-testid="project-section"] [data-project-name]')].map(
          (node) => node.getAttribute("data-project-name"),
        ),
      );
    const historyTaskSelector =
      '[data-testid="conversation-section"] [data-testid="task-item-e2e-order-a-history"]';
    await $('[data-project-name="empty-saved"]').waitForExist({ timeout: 30_000 });
    expect(await readNames()).toEqual(SAVED_PROJECT_NAMES);
    await expect($(historyTaskSelector)).toHaveText(expect.stringContaining("E2E_ORDER_a-history"));
    expect(await $('[data-testid="task-item-e2e-order-archived-history"]').isExisting()).toBe(
      false,
    );
    expect(await $('[data-testid="task-item-e2e-order-deleted-history"]').isExisting()).toBe(false);

    const home = process.env.MYTHIC_HARNESS_E2E_HOME_DIR!;
    const db = new DatabaseSync(join(home, ".mythic-harness/v2/tasks-index.sqlite"), {
      readOnly: true,
    });
    try {
      for (const { name, archived, deleted } of SAVED_TASK_STATES) {
        expect(
          db
            .prepare(
              "SELECT project_id,workspace_path,title,archived,deleted FROM tasks WHERE task_id=?",
            )
            .get(`e2e-order-${name}`),
        ).toEqual({
          project_id: null,
          workspace_path: join(
            home,
            "MythicHarnessProject",
            ".mythic-harness-e2e",
            "project-upgrade-order",
            name,
          ),
          title: `E2E_ORDER_${name}`,
          archived,
          deleted,
        });
      }
      expect(
        db
          .prepare("SELECT name FROM projects WHERE deleted=0 ORDER BY position")
          .all()
          .map((row) => row.name),
      ).toEqual(SAVED_PROJECT_NAMES);
    } finally {
      db.close();
    }

    await browser.refresh();
    await waitForWorkspaceApp(DEFAULT_WORKSPACE, 45_000);
    await $('[data-project-name="empty-saved"]').waitForExist({ timeout: 30_000 });
    expect(await readNames()).toEqual(SAVED_PROJECT_NAMES);
    await expect($(historyTaskSelector)).toHaveText(expect.stringContaining("E2E_ORDER_a-history"));
    await browser.saveScreenshot(
      join(process.env.MYTHIC_HARNESS_E2E_ARTIFACT_DIR!, "project-upgrade-refreshed.png"),
    );
  });

  it("VP28：当前后端的导入会话可以取消置顶和归档", async () => {
    const row = $(`[data-testid="task-item-${CURRENT_IMPORTED_TASK_ID}"]`);
    await expect(row).toHaveText(expect.stringContaining("E2E_CURRENT_IMPORTED"));
    await row.$('button[aria-label="取消置顶任务"], button[aria-label="Unpin task"]').click();
    const unpinned = $(
      `[data-testid="conversation-section"] [data-testid="task-item-${CURRENT_IMPORTED_TASK_ID}"]`,
    );
    await unpinned.waitForDisplayed();
    // 取消置顶会把行移到任务区，需跟随新行 hover 才展示桌面归档操作。
    await browser.action("pointer").move({ x: 4, y: 4 }).perform();
    await unpinned.moveTo();
    const archiveButtonId = testId(TID_TASK_ARCHIVE, CURRENT_IMPORTED_TASK_ID);
    await clickTestIdByDom(archiveButtonId, { timeoutMsg: "导入会话的归档按钮未出现" });
    await $(`[data-archive-confirming-task-id="${CURRENT_IMPORTED_TASK_ID}"]`).waitForExist();
    await clickTestIdByDom(archiveButtonId, { timeoutMsg: "导入会话的归档确认按钮未出现" });
    await unpinned.waitForExist({ reverse: true });
    const db = new DatabaseSync(
      join(process.env.MYTHIC_HARNESS_E2E_HOME_DIR!, ".mythic-harness/v2/tasks-index.sqlite"),
      { readOnly: true },
    );
    try {
      expect(
        db
          .prepare("SELECT provider,migration_source,pinned,archived FROM tasks WHERE task_id=?")
          .get(CURRENT_IMPORTED_TASK_ID),
      ).toEqual({ provider: "glm", migration_source: "claudeCode", pinned: 0, archived: 1 });
    } finally {
      db.close();
    }
  });
});
