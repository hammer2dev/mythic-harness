import {
  collectVisibleMythicHarnessBackgroundTaskControlItems,
  getMythicHarnessBackgroundTaskControlItemElapsedMs,
  isActiveMythicHarnessBackgroundTaskControlItem,
  parseMythicHarnessBackgroundTaskControlItems,
  type MythicHarnessBackgroundTaskControlItem,
  type MythicHarnessBackgroundTaskControlStatus,
} from "./background-task-controls.js";

export type MythicHarnessBackgroundBashJobStatus = MythicHarnessBackgroundTaskControlStatus;
export type MythicHarnessBackgroundBashJob = MythicHarnessBackgroundTaskControlItem & {
  taskKind: "bash";
};

export function parseMythicHarnessBackgroundBashJobs(value: unknown): MythicHarnessBackgroundBashJob[] {
  return parseMythicHarnessBackgroundTaskControlItems(value).filter(isBackgroundBashJob);
}

export function isActiveMythicHarnessBackgroundBashJob(job: MythicHarnessBackgroundBashJob): boolean {
  return isActiveMythicHarnessBackgroundTaskControlItem(job);
}

export function getMythicHarnessBackgroundBashJobElapsedMs(
  job: MythicHarnessBackgroundBashJob,
  now = Date.now(),
): number {
  return getMythicHarnessBackgroundTaskControlItemElapsedMs(job, now);
}

export function collectVisibleMythicHarnessBackgroundBashJobs(
  jobs: readonly MythicHarnessBackgroundBashJob[],
  now = Date.now(),
  thresholdMs = 30_000,
): Array<MythicHarnessBackgroundBashJob & { elapsedMs: number }> {
  return collectVisibleMythicHarnessBackgroundTaskControlItems(jobs, now, thresholdMs) as Array<
    MythicHarnessBackgroundBashJob & { elapsedMs: number }
  >;
}

function isBackgroundBashJob(job: MythicHarnessBackgroundTaskControlItem): job is MythicHarnessBackgroundBashJob {
  return job.taskKind === "bash";
}
