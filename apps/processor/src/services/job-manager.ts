import crypto from "node:crypto";
import type {
  AddImageToMp3Options,
  AddTransitionOptions,
  AudioToVideoOptions,
  BlurImageOptions,
  BrightenImageOptions,
  ChangeAudioSpeedOptions,
  ChangeBackgroundOptions,
  ChangeGifSpeedOptions,
  CompressAudioOptions,
  CompressImageOptions,
  ConversionMode,
  ConvertAudioOptions,
  ConvertImageOptions,
  ConvertVideoOptions,
  CropImageOptions,
  CutAudioOptions,
  ExtractFromVideoOptions,
  GifToVideoOptions,
  ImageToVideoOptions,
  IncreaseVolumeOptions,
  JobOutputInfo,
  JobPublicRecord,
  JobStage,
  JobStatus,
  MergeAudioOptions,
  MergeImagesOptions,
  MixAudioOptions,
  RemoveBackgroundOptions,
  RemoveNoiseOptions,
  RemoveSilenceOptions,
  RepairM4aOptions,
  RemoveAudioFromVideoOptions,
  ResizeImageOptions,
  RotateImageOptions,
  ToolId,
  VideoEditOptions,
  VideoToAudioOptions,
  WatermarkImageOptions,
} from "@convertonlinething/shared";
import type { ProgressService } from "./progress";
import type { StorageAdapter } from "./storage";

export type AnyJobOptions =
  | AddImageToMp3Options
  | VideoToAudioOptions
  | ConvertAudioOptions
  | ConvertVideoOptions
  | BlurImageOptions
  | BrightenImageOptions
  | CropImageOptions
  | ResizeImageOptions
  | RotateImageOptions
  | WatermarkImageOptions
  | MergeImagesOptions
  | CompressImageOptions
  | ConvertImageOptions
  | ChangeBackgroundOptions
  | RemoveBackgroundOptions
  | ExtractFromVideoOptions
  | ImageToVideoOptions
  | GifToVideoOptions
  | ChangeGifSpeedOptions
  | ChangeAudioSpeedOptions
  | CompressAudioOptions
  | CutAudioOptions
  | IncreaseVolumeOptions
  | MergeAudioOptions
  | MixAudioOptions
  | AudioToVideoOptions
  | RemoveNoiseOptions
  | RepairM4aOptions
  | AddTransitionOptions
  | RemoveAudioFromVideoOptions
  | RemoveSilenceOptions
  | VideoEditOptions;

export interface InternalJobRecord {
  id: string;
  downloadToken: string;
  toolId: ToolId;
  mode:
    | ConversionMode
    | "extract-audio"
    | "convert-audio"
    | "convert-video"
    | "blur-image"
    | "brighten-image"
    | "cut-image"
    | "resize-image"
    | "rotate-image"
    | "watermark-image"
    | "merge-images"
    | "compress-image"
    | "convert-image"
    | "change-background"
    | "remove-background"
    | "extract-from-video"
    | "image-to-video"
    | "gif-to-video"
    | "change-gif-speed"
    | "change-audio-speed"
    | "compress-audio"
    | "cut-audio"
    | "increase-volume"
    | "merge-audio"
    | "mix-audio"
    | "audio-to-video"
    | "remove-noise"
    | "repair-m4a"
    | "add-transition"
    | "remove-audio-from-video"
    | "remove-silence"
    | "video-edit";
  status: JobStatus;
  options: AnyJobOptions;
  audioPath?: string;
  audioPaths?: string[];
  imagePath?: string;
  imagePaths?: string[];
  logoPath?: string;
  backgroundImagePath?: string;
  videoPath?: string;
  videoPaths?: string[];
  originalAudioName: string;
  workDir: string;
  outputPath?: string;
  output?: JobOutputInfo;
  warnings?: string[];
  error?: string;
  createdAt: string;
  updatedAt: string;
  expiresAtMs?: number;
  abortController: AbortController;
}

const TERMINAL_STATUSES = new Set<JobStatus>(["completed", "failed", "cancelled"]);

export class JobManager {
  private readonly jobs = new Map<string, InternalJobRecord>();
  private readonly queue: string[] = [];
  private activeCount = 0;
  private workerFn?: (job: InternalJobRecord) => Promise<void>;

  constructor(
    private readonly maxConcurrent: number,
    private readonly outputTtlSeconds: number,
    private readonly progress: ProgressService,
    private readonly storage: StorageAdapter,
  ) {}

  setWorker(fn: (job: InternalJobRecord) => Promise<void>): void {
    this.workerFn = fn;
  }

  getQueueDepth(): number {
    return this.queue.length;
  }

  getActiveCount(): number {
    return this.activeCount;
  }

  getStatusCounts(): Record<JobStatus, number> {
    const counts: Record<JobStatus, number> = {
      queued: 0,
      processing: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
    };
    for (const job of this.jobs.values()) {
      counts[job.status] += 1;
    }
    return counts;
  }

  verifyDownloadToken(jobId: string, providedToken?: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job || !providedToken) return false;
    const a = Buffer.from(job.downloadToken, "utf8");
    const b = Buffer.from(providedToken, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  async cancelAllActive(): Promise<void> {
    const ids = Array.from(this.jobs.keys());
    for (const id of ids) {
      const job = this.jobs.get(id);
      if (job && (job.status === "queued" || job.status === "processing")) {
        await this.cancelAndDelete(id);
      }
    }
  }

  generateId(): string {
    return crypto.randomUUID();
  }

  enqueue(input: {
    id: string;
    toolId?: ToolId;
    options: AnyJobOptions;
    audioPath?: string;
    audioPaths?: string[];
    imagePath?: string;
    imagePaths?: string[];
    logoPath?: string;
    backgroundImagePath?: string;
    videoPath?: string;
    videoPaths?: string[];
    originalAudioName: string;
    workDir: string;
  }): InternalJobRecord {
    const now = new Date().toISOString();
    const toolId: ToolId = input.toolId ?? "add-image-to-mp3";
    const mode =
      toolId === "video-to-audio"
        ? "extract-audio"
        : toolId === "audio-converter"
          ? "convert-audio"
          : toolId === "video-converter"
            ? "convert-video"
            : toolId === "blur-image"
              ? "blur-image"
              : toolId === "brighten-image"
                ? "brighten-image"
                : toolId === "cut-image"
                  ? "cut-image"
                  : toolId === "resize-image"
                    ? "resize-image"
                    : toolId === "rotate-image"
                      ? "rotate-image"
                      : toolId === "watermark-image"
                        ? "watermark-image"
                        : toolId === "merge-images"
                          ? "merge-images"
                          : toolId === "compress-image"
                            ? "compress-image"
                          : toolId === "convert-image"
                            ? "convert-image"
                            : toolId === "change-background"
                              ? "change-background"
                              : toolId === "remove-background"
                                ? "remove-background"
                                : toolId === "extract-from-video"
                                  ? "extract-from-video"
                                  : toolId === "image-to-video"
                                    ? "image-to-video"
                                    : toolId === "gif-to-video"
                                      ? "gif-to-video"
                                      : toolId === "change-gif-speed"
                                        ? "change-gif-speed"
                                        : toolId === "change-audio-speed"
                                          ? "change-audio-speed"
                                          : toolId === "compress-audio"
                                            ? "compress-audio"
                                            : toolId === "cut-audio"
                                              ? "cut-audio"
                                              : toolId === "increase-volume"
                                                ? "increase-volume"
                                                : toolId === "merge-audio"
                                                  ? "merge-audio"
                                                  : toolId === "mix-audio"
                                                    ? "mix-audio"
                                                    : toolId === "audio-to-video"
                                                      ? "audio-to-video"
                                                      : toolId === "remove-noise"
                                                        ? "remove-noise"
                                                        : toolId === "repair-m4a"
                                                          ? "repair-m4a"
                                                          : toolId === "add-transition"
                                                            ? "add-transition"
                                                            : toolId === "remove-audio-from-video"
                                                              ? "remove-audio-from-video"
                                                              : toolId === "remove-silence"
                                                                ? "remove-silence"
                                                                : toolId === "video-edit"
                                                                  ? "video-edit"
                                                                  : (input.options as AddImageToMp3Options).mode;

    const record: InternalJobRecord = {
      id: input.id,
      downloadToken: crypto.randomBytes(24).toString("base64url"),
      toolId,
      mode,
      status: "queued",
      options: input.options,
      audioPath: input.audioPath,
      audioPaths: input.audioPaths,
      imagePath: input.imagePath,
      imagePaths: input.imagePaths,
      logoPath: input.logoPath,
      backgroundImagePath: input.backgroundImagePath,
      videoPath: input.videoPath,
      videoPaths: input.videoPaths,
      originalAudioName: input.originalAudioName,
      workDir: input.workDir,
      createdAt: now,
      updatedAt: now,
      abortController: new AbortController(),
    };

    this.jobs.set(record.id, record);
    this.progress.update(record.id, 5, "preparing", "Queued for processing...", "queued");
    this.queue.push(record.id);
    this.drainQueue();
    return record;
  }

  getInternal(jobId: string): InternalJobRecord | undefined {
    return this.jobs.get(jobId);
  }

  getPublic(jobId: string, includeToken = false): JobPublicRecord | undefined {
    const job = this.jobs.get(jobId);
    if (!job) return undefined;
    return {
      id: job.id,
      toolId: job.toolId,
      mode: job.mode,
      status: job.status,
      progress: this.progress.get(job.id),
      downloadToken: includeToken ? job.downloadToken : undefined,
      output: job.output,
      warnings: job.warnings,
      error: job.error,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      expiresAt: job.expiresAtMs ? new Date(job.expiresAtMs).toISOString() : undefined,
    };
  }

  updateProgress(jobId: string, percent: number, stage: JobStage, message: string): void {
    const job = this.jobs.get(jobId);
    if (!job || TERMINAL_STATUSES.has(job.status)) return;
    const current = this.progress.get(jobId);
    const monotonicPercent = Math.max(current.percent, Math.min(99, Math.round(percent)));
    job.updatedAt = new Date().toISOString();
    this.progress.update(jobId, monotonicPercent, stage, message, job.status);
  }

  markCompleted(
    jobId: string,
    outputPath: string,
    output: JobOutputInfo,
    warnings?: string[],
  ): void {
    const job = this.jobs.get(jobId);
    if (!job || TERMINAL_STATUSES.has(job.status)) return;
    job.status = "completed";
    job.outputPath = outputPath;
    job.output = output;
    job.warnings = warnings && warnings.length > 0 ? warnings : undefined;
    job.updatedAt = new Date().toISOString();
    job.expiresAtMs = Date.now() + this.outputTtlSeconds * 1000;
    this.progress.update(jobId, 100, "completed", "Conversion complete.", "completed", true);
  }

  markFailed(jobId: string, errorMessage: string): void {
    const job = this.jobs.get(jobId);
    if (!job || TERMINAL_STATUSES.has(job.status)) return;
    job.status = "failed";
    job.error = errorMessage;
    job.updatedAt = new Date().toISOString();
    job.expiresAtMs = Date.now() + 5 * 60 * 1000;
    this.progress.update(jobId, 0, "failed", errorMessage, "failed", true);
  }

  async cancelAndDelete(jobId: string): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job) return false;

    job.status = "cancelled";
    job.abortController.abort();
    const queueIndex = this.queue.indexOf(jobId);
    if (queueIndex >= 0) this.queue.splice(queueIndex, 1);

    this.progress.update(jobId, 0, "cancelled", "Job cancelled and files removed.", "cancelled", true);
    this.jobs.delete(jobId);
    this.progress.delete(jobId);
    await this.storage.removeJobDir(jobId);
    return true;
  }

  async sweepExpired(nowMs: number = Date.now()): Promise<number> {
    let removed = 0;
    for (const [id, job] of this.jobs.entries()) {
      if (job.expiresAtMs && nowMs >= job.expiresAtMs) {
        this.jobs.delete(id);
        this.progress.delete(id);
        await this.storage.removeJobDir(id);
        removed += 1;
      }
    }

    // Also purge any orphaned directories left behind after a crash/restart.
    const activeIds = new Set(this.jobs.keys());
    removed += await this.storage.sweepStaleDiskDirs(this.outputTtlSeconds * 1000, activeIds);
    return removed;
  }

  private drainQueue(): void {
    if (!this.workerFn) return;
    while (this.activeCount < this.maxConcurrent && this.queue.length > 0) {
      const nextId = this.queue.shift();
      if (!nextId) break;
      const job = this.jobs.get(nextId);
      if (!job || job.status === "cancelled") continue;

      this.activeCount += 1;
      job.status = "processing";
      job.updatedAt = new Date().toISOString();

      void this.workerFn(job).finally(() => {
        this.activeCount -= 1;
        this.drainQueue();
      });
    }
  }
}
