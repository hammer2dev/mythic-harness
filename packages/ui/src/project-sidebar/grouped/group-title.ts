import { CRON_DEFAULT_GROUP_ID } from "@mythic-harness/shared";

/** 定时任务组显示本地化标题。 */
function getTaskGroupDisplayTitle(
  group: { id: string; title: string },
  cronTitle: string,
): string {
  if (group.id === CRON_DEFAULT_GROUP_ID) return cronTitle;
  return group.title;
}

export { getTaskGroupDisplayTitle };
