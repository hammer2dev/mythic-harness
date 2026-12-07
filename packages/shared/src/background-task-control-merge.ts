import type { MythicHarnessBackgroundTaskControlItem } from "./background-task-controls.js";

export function mergeMythicHarnessBackgroundTaskControlItems(
  current: readonly MythicHarnessBackgroundTaskControlItem[],
  updates: readonly MythicHarnessBackgroundTaskControlItem[],
): MythicHarnessBackgroundTaskControlItem[] {
  const jobsById = new Map(current.map((job) => [job.jobId, job] as const));
  for (const job of updates) {
    jobsById.set(job.jobId, job);
  }
  return Array.from(jobsById.values());
}
