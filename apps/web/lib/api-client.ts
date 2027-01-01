import type {
  AddImageToMp3Options,
  AddTransitionOptions,
  AudioInspectionResult,
  AudioToVideoOptions,
  BlurImageOptions,
  BrightenImageOptions,
  ChangeAudioSpeedOptions,
  ChangeBackgroundOptions,
  ChangeGifSpeedOptions,
  CompressAudioOptions,
  CompressImageOptions,
  ConvertAudioOptions,
  ConvertImageOptions,
  ConvertVideoOptions,
  CropImageOptions,
  CutAudioOptions,
  ExtractFromVideoOptions,
  GifToVideoOptions,
  ImageInspectionResult,
  ImageToVideoOptions,
  IncreaseVolumeOptions,
  JobPublicRecord,
  MergeAudioOptions,
  MergeImagesOptions,
  MixAudioOptions,
  ProcessorCapabilities,
  RemoveBackgroundOptions,
  RemoveNoiseOptions,
  RemoveSilenceOptions,
  RemoveAudioFromVideoOptions,
  RepairM4aOptions,
  ResizeImageOptions,
  RotateImageOptions,
  VideoEditOptions,
  VideoInspectionResult,
  VideoToAudioOptions,
  WatermarkImageOptions,
} from "@convertonlinething/shared";

export const PROCESSOR_URL =
  process.env.NEXT_PUBLIC_PROCESSOR_URL ?? "http://localhost:4000";

export async function checkProcessorHealth(): Promise<{
  status: string;
  binaries?: { ffmpeg: boolean; ffprobe: boolean; imagemagick: boolean };
}> {
  const res = await fetch(`${PROCESSOR_URL}/v1/health`, { cache: "no-store" });
  if (!res.ok) throw new Error("Processing service is unavailable.");
  return res.json();
}

export async function getProcessorCapabilities(): Promise<ProcessorCapabilities> {
  const res = await fetch(`${PROCESSOR_URL}/v1/capabilities`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Could not query processor audio capabilities.");
  }
  return res.json();
}

export async function inspectMediaFile(
  file: File,
  kind: "audio" | "image" | "video",
): Promise<
  | { kind: "audio"; audio: AudioInspectionResult }
  | { kind: "image"; image: ImageInspectionResult }
  | { kind: "video"; video: VideoInspectionResult }
> {
  const form = new FormData();
  form.append(kind, file, file.name);

  const res = await fetch(`${PROCESSOR_URL}/v1/inspect`, {
    method: "POST",
    body: form,
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    kind?: "audio" | "image" | "video";
    audio?: AudioInspectionResult;
    image?: ImageInspectionResult;
    video?: VideoInspectionResult;
  };
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to inspect file.");
  }
  return data as
    | { kind: "audio"; audio: AudioInspectionResult }
    | { kind: "image"; image: ImageInspectionResult }
    | { kind: "video"; video: VideoInspectionResult };
}

export function submitVideoToAudioJob(
  videoFile: File,
  options: VideoToAudioOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/video-to-audio`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("video", videoFile, videoFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

/**
 * Streams MP3 + image + validated options using XMLHttpRequest so the UI receives
 * genuine upload progress percentages (0–100%).
 */
export function submitConversionJob(
  audioFile: File,
  imageFile: File,
  options: AddImageToMp3Options,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Ignore parse error; fallback message used below.
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export async function getJobStatus(jobId: string): Promise<JobPublicRecord> {
  const res = await fetch(`${PROCESSOR_URL}/v1/jobs/${encodeURIComponent(jobId)}`, {
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & JobPublicRecord;
  if (!res.ok) {
    throw new Error(data.error ?? "Could not fetch job status.");
  }
  return data;
}

export async function deleteJob(jobId: string, token?: string): Promise<void> {
  const qs = token ? `?token=${encodeURIComponent(token)}` : "";
  await fetch(`${PROCESSOR_URL}/v1/jobs/${encodeURIComponent(jobId)}${qs}`, {
    method: "DELETE",
  });
}

export function submitMediaConversionJob(
  kind: "audio" | "video",
  file: File,
  options: ConvertAudioOptions | ConvertVideoOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  const endpoint = kind === "audio" ? "/v1/jobs/convert-audio" : "/v1/jobs/convert-video";
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}${endpoint}`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append(kind, file, file.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitBlurImageJob(
  imageFile: File,
  options: BlurImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/blur-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitBrightenImageJob(
  imageFile: File,
  options: BrightenImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/brighten-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitCutImageJob(
  imageFile: File,
  options: CropImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/cut-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitResizeImageJob(
  imageFile: File,
  options: ResizeImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/resize-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitRotateImageJob(
  imageFile: File,
  options: RotateImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/rotate-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitWatermarkImageJob(
  imageFile: File,
  logoFile: File | null,
  options: WatermarkImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/watermark-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    if (logoFile) form.append("logo", logoFile, logoFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitMergeImagesJob(
  files: File[],
  options: MergeImagesOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/merge-images`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    for (const file of files) {
      form.append("images", file, file.name);
    }
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitCompressImageJob(
  imageFile: File,
  options: CompressImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/compress-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitVideoEditJob(
  files: { videos: File[]; audio?: File | null; image?: File | null },
  options: VideoEditOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/video-edit`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    for (const v of files.videos) form.append("videos", v, v.name);
    if (files.audio) form.append("audio", files.audio, files.audio.name);
    if (files.image) form.append("image", files.image, files.image.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitRemoveSilenceJob(
  audioFile: File,
  options: RemoveSilenceOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/remove-silence`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitRemoveAudioFromVideoJob(
  videoFile: File,
  options: RemoveAudioFromVideoOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/remove-audio-from-video`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("video", videoFile, videoFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitAddTransitionJob(
  files: File[],
  options: AddTransitionOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/add-transition`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    for (const file of files) {
      form.append("audios", file, file.name);
    }
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitRepairM4aJob(
  audioFile: File,
  options: RepairM4aOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/repair-m4a`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitRemoveNoiseJob(
  audioFile: File,
  options: RemoveNoiseOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/remove-noise`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitAudioToVideoJob(
  audioFile: File,
  options: AudioToVideoOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/audio-to-video`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitMixAudioJob(
  files: File[],
  options: MixAudioOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/mix-audio`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    for (const file of files) {
      form.append("audios", file, file.name);
    }
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitMergeAudioJob(
  files: File[],
  options: MergeAudioOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/merge-audio`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    for (const file of files) {
      form.append("audios", file, file.name);
    }
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitIncreaseVolumeJob(
  audioFile: File,
  options: IncreaseVolumeOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/increase-volume`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitCutAudioJob(
  audioFile: File,
  options: CutAudioOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/cut-audio`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitCompressAudioJob(
  audioFile: File,
  options: CompressAudioOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/compress-audio`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitChangeAudioSpeedJob(
  audioFile: File,
  options: ChangeAudioSpeedOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/change-audio-speed`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("audio", audioFile, audioFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitChangeGifSpeedJob(
  gifFile: File,
  options: ChangeGifSpeedOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/change-gif-speed`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", gifFile, gifFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitGifToVideoJob(
  gifFile: File,
  options: GifToVideoOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/gif-to-video`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", gifFile, gifFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitImageToVideoJob(
  imageFile: File,
  options: ImageToVideoOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/image-to-video`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitExtractFromVideoJob(
  videoFile: File,
  options: ExtractFromVideoOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/extract-from-video`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("video", videoFile, videoFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitRemoveBackgroundJob(
  imageFile: File,
  options: RemoveBackgroundOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/remove-background`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitChangeBackgroundJob(
  imageFile: File,
  backgroundFile: File | null,
  options: ChangeBackgroundOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/change-background`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    if (backgroundFile) form.append("background", backgroundFile, backgroundFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function submitConvertImageJob(
  imageFile: File,
  options: ConvertImageOptions,
  onUploadProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<JobPublicRecord> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${PROCESSOR_URL}/v1/jobs/convert-image`, true);

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new Error("Upload cancelled."));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(
        new Error(
          "Could not reach the processing service. Verify the processor backend is running and try again.",
        ),
      );
    };

    xhr.onabort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Upload cancelled."));
    };

    xhr.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // Fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as unknown as JobPublicRecord);
      } else {
        reject(
          new Error(
            typeof body.error === "string"
              ? body.error
              : `Upload failed with status ${xhr.status}.`,
          ),
        );
      }
    };

    const form = new FormData();
    form.append("image", imageFile, imageFile.name);
    form.append("options", JSON.stringify(options));
    xhr.send(form);
  });
}

export function getJobEventsUrl(jobId: string): string {
  return `${PROCESSOR_URL}/v1/jobs/${encodeURIComponent(jobId)}/events`;
}

export function getJobDownloadUrl(jobId: string, token?: string): string {
  const qs = token ? `?token=${encodeURIComponent(token)}` : "";
  return `${PROCESSOR_URL}/v1/jobs/${encodeURIComponent(jobId)}/download${qs}`;
}
