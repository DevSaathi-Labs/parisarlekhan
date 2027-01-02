import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

/**
 * Storage abstraction designed so local temp storage can later be swapped
 * for Cloudflare R2 or another S3-compatible object store without changing routes.
 */
export interface StorageAdapter {
  ensureJobDir(jobId: string): Promise<string>;
  getJobDir(jobId: string): string;
  createReadStream(filePath: string): fs.ReadStream;
  removeFile(filePath: string): Promise<void>;
  removeJobDir(jobId: string): Promise<void>;
  sweepStaleDiskDirs(maxAgeMs: number, activeJobIds: ReadonlySet<string>): Promise<number>;
  fileSize(filePath: string): Promise<number>;
}

export class LocalStorageAdapter implements StorageAdapter {
  private readonly jobsRoot: string;

  constructor(private readonly baseDir: string) {
    this.jobsRoot = path.resolve(this.baseDir, "jobs");
  }

  getJobDir(jobId: string): string {
    const safeId = jobId.replace(/[^a-zA-Z0-9-]/g, "");
    if (!safeId) {
      throw new Error("Invalid job identifier.");
    }
    const resolved = path.resolve(this.jobsRoot, safeId);
    if (!resolved.startsWith(this.jobsRoot + path.sep)) {
      throw new Error("Resolved job directory escapes the configured temp root.");
    }
    return resolved;
  }

  async ensureJobDir(jobId: string): Promise<string> {
    const dir = this.getJobDir(jobId);
    await fsp.mkdir(dir, { recursive: true });
    return dir;
  }

  createReadStream(filePath: string): fs.ReadStream {
    return fs.createReadStream(filePath);
  }

  async removeFile(filePath: string): Promise<void> {
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(this.jobsRoot + path.sep)) {
      return;
    }
    await fsp.rm(resolved, { force: true });
  }

  async removeJobDir(jobId: string): Promise<void> {
    const dir = this.getJobDir(jobId);
    await fsp.rm(dir, { recursive: true, force: true });
  }

  async sweepStaleDiskDirs(
    maxAgeMs: number,
    activeJobIds: ReadonlySet<string>,
  ): Promise<number> {
    let entries: fs.Dirent[];
    try {
      entries = await fsp.readdir(this.jobsRoot, { withFileTypes: true });
    } catch {
      return 0;
    }

    const now = Date.now();
    let removed = 0;

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (activeJobIds.has(entry.name)) continue;

      const candidate = path.resolve(this.jobsRoot, entry.name);
      if (!candidate.startsWith(this.jobsRoot + path.sep)) continue;

      try {
        const stat = await fsp.stat(candidate);
        if (now - stat.mtimeMs >= maxAgeMs) {
          await fsp.rm(candidate, { recursive: true, force: true });
          removed += 1;
        }
      } catch {
        // Ignore individual entry race conditions during sweep.
      }
    }

    return removed;
  }

  async fileSize(filePath: string): Promise<number> {
    const stat = await fsp.stat(filePath);
    return stat.size;
  }
}
