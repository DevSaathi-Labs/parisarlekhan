import { EventEmitter } from "node:events";
import type { JobProgressSnapshot, JobStage } from "@convertonlinething/shared";

export interface ProgressBusEvent {
  jobId: string;
  progress: JobProgressSnapshot;
  status: string;
  done?: boolean;
}

export class ProgressService {
  private readonly emitter = new EventEmitter();
  private readonly latest = new Map<string, JobProgressSnapshot>();

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  update(
    jobId: string,
    percent: number,
    stage: JobStage,
    message: string,
    status: string,
    done = false,
  ): JobProgressSnapshot {
    const snapshot: JobProgressSnapshot = {
      percent: Math.min(100, Math.max(0, Math.round(percent))),
      stage,
      message,
      updatedAt: new Date().toISOString(),
    };
    this.latest.set(jobId, snapshot);
    this.emitter.emit(jobId, { jobId, progress: snapshot, status, done } satisfies ProgressBusEvent);
    return snapshot;
  }

  get(jobId: string): JobProgressSnapshot {
    return (
      this.latest.get(jobId) ?? {
        percent: 0,
        stage: "validating",
        message: "Queued for processing",
        updatedAt: new Date().toISOString(),
      }
    );
  }

  subscribe(jobId: string, listener: (event: ProgressBusEvent) => void): () => void {
    this.emitter.on(jobId, listener);
    return () => {
      this.emitter.off(jobId, listener);
    };
  }

  delete(jobId: string): void {
    this.latest.delete(jobId);
  }
}
