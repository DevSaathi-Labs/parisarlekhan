import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { JobManager } from "../../apps/processor/src/services/job-manager";
import { ProgressService } from "../../apps/processor/src/services/progress";
import { LocalStorageAdapter } from "../../apps/processor/src/services/storage";

describe("JobManager lifecycle & terminal-state guards", () => {
  it("prevents backward progress and ignores updates after terminal state", () => {
    const progress = new ProgressService();
    const storage = new LocalStorageAdapter(path.join(os.tmpdir(), "cot-unit-test"));
    const manager = new JobManager(2, 3600, progress, storage);

    const id = manager.generateId();
    manager.enqueue({
      id,
      options: { mode: "embed-cover", metadata: {}, backgroundColor: "#000000" },
      audioPath: "a.mp3",
      imagePath: "i.jpg",
      originalAudioName: "a.mp3",
      workDir: storage.getJobDir(id),
    });

    manager.updateProgress(id, 40, "processing", "Working...");
    manager.updateProgress(id, 15, "processing", "Stale event");
    expect(manager.getPublic(id)?.progress.percent).toBe(40);

    manager.markCompleted(id, "out.mp3", {
      filename: "out.mp3",
      mimeType: "audio/mpeg",
      format: "mp3",
      sizeBytes: 1234,
    });
    expect(manager.getPublic(id)?.status).toBe("completed");
    expect(manager.getPublic(id)?.progress.percent).toBe(100);

    // Late failure or progress must not overwrite completed state
    manager.updateProgress(id, 50, "processing", "Late progress");
    manager.markFailed(id, "Late error");
    expect(manager.getPublic(id)?.status).toBe("completed");
    expect(manager.getPublic(id)?.progress.percent).toBe(100);
  });

  it("rejects empty or invalid job identifiers in LocalStorageAdapter", () => {
    const storage = new LocalStorageAdapter(path.join(os.tmpdir(), "cot-unit-test"));
    expect(() => storage.getJobDir("../../../")).toThrow();
    expect(() => storage.getJobDir("")).toThrow();
    expect(storage.getJobDir("abc-123")).toContain("abc-123");
  });
});
