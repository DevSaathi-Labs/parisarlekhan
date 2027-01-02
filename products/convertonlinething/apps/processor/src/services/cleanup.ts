import type { JobManager } from "./job-manager";

export function startCleanupSchedule(
  jobManager: JobManager,
  intervalMs: number = 5 * 60 * 1000,
): NodeJS.Timeout {
  const timer = setInterval(() => {
    void jobManager.sweepExpired().catch(() => {
      // Keep periodic cleanup resilient without crashing the server.
    });
  }, intervalMs);
  timer.unref();
  return timer;
}
