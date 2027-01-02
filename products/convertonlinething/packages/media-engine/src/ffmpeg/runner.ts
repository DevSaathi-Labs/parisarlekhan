import { spawn } from "node:child_process";

export interface FfmpegProgressEvent {
  outTimeUs?: number;
  percent?: number;
  speed?: string;
  progress?: "continue" | "end";
}

export interface RunCommandOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  onStdoutLine?: (line: string) => void;
}

export interface CommandResult {
  stdout: string;
  stderr: string;
}

export function parseFfmpegProgressLine(
  line: string,
  targetDurationSeconds?: number,
): FfmpegProgressEvent | null {
  const trimmed = line.trim();
  const eqIndex = trimmed.indexOf("=");
  if (eqIndex <= 0) return null;

  const key = trimmed.slice(0, eqIndex);
  const value = trimmed.slice(eqIndex + 1);

  if (key === "out_time_us" || key === "out_time_ms") {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) return null;
    const outTimeUs = key === "out_time_ms" ? num : num;
    let percent: number | undefined;
    if (targetDurationSeconds && targetDurationSeconds > 0) {
      percent = Math.min(99, Math.max(0, (outTimeUs / 1_000_000 / targetDurationSeconds) * 100));
    }
    return { outTimeUs, percent };
  }

  if (key === "speed") {
    return { speed: value };
  }

  if (key === "progress" && (value === "continue" || value === "end")) {
    return {
      progress: value,
      percent: value === "end" ? 100 : undefined,
    };
  }

  return null;
}

export function redactTempPaths(message: string): string {
  if (!message) return message;
  // Split on whitespace/quotes in linear time to avoid polynomial regex backtracking
  return message.replace(/[^\s'"]+/g, (token) => {
    const lower = token.toLowerCase();
    const isWindowsTemp =
      token.length >= 3 &&
      /[a-z]/i.test(token[0] ?? "") &&
      token[1] === ":" &&
      token[2] === "\\" &&
      lower.includes("convertonlinething");
    const isUnixJobsTemp =
      token.includes("/") && lower.includes("convertonlinething/jobs/");
    const isUnixTmp = token.startsWith("/tmp/") && token.length > 5;
    if (isWindowsTemp || isUnixJobsTemp || isUnixTmp) {
      return "[temp-path]";
    }
    return token;
  });
}

export function runBinary(
  binaryPath: string,
  args: string[],
  options: RunCommandOptions = {},
): Promise<CommandResult> {
  const { timeoutMs = 5 * 60 * 1000, signal, onStdoutLine } = options;

  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, args, {
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let lineBuffer = "";
    let settled = false;

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
      if (err) {
        reject(err);
      } else {
        resolve({ stdout, stderr });
      }
    };

    const killChild = () => {
      if (!child.killed) {
        child.kill("SIGKILL");
      }
    };

    const timer = setTimeout(() => {
      killChild();
      finish(new Error(`Command timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);

    const onAbort = () => {
      killChild();
      finish(new Error("Processing cancelled."));
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      if (stdout.length < 512_000) stdout += text;

      if (onStdoutLine) {
        lineBuffer += text;
        const lines = lineBuffer.split(/\r?\n/);
        lineBuffer = lines.pop() ?? "";
        for (const line of lines) {
          onStdoutLine(line);
        }
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 512_000) stderr += chunk.toString("utf8");
    });

    child.on("error", (err) => {
      finish(new Error(`Failed to start ${binaryPath}: ${err.message}`));
    });

    child.on("close", (code) => {
      if (onStdoutLine && lineBuffer.length > 0) {
        onStdoutLine(lineBuffer);
      }
      if (code === 0) {
        finish();
      } else {
        const tail = redactTempPaths(stderr.trim().split(/\r?\n/).slice(-5).join(" "));
        finish(new Error(`${binaryPath} exited with code ${code}${tail ? `: ${tail}` : ""}`));
      }
    });
  });
}

export async function runFfmpeg(
  args: string[],
  options: {
    ffmpegPath?: string;
    targetDurationSeconds?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
    onProgress?: (percent: number, speed?: string) => void;
  } = {},
): Promise<CommandResult> {
  const ffmpegPath = options.ffmpegPath ?? process.env.FFMPEG_PATH ?? "ffmpeg";
  const fullArgs = ["-hide_banner", "-nostats", "-progress", "pipe:1", ...args];

  return runBinary(ffmpegPath, fullArgs, {
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    onStdoutLine: options.onProgress
      ? (line) => {
          const event = parseFfmpegProgressLine(line, options.targetDurationSeconds);
          if (event && event.percent !== undefined) {
            options.onProgress?.(event.percent, event.speed);
          }
        }
      : undefined,
  });
}

export async function checkBinaryAvailable(binaryPath: string, versionArg: string): Promise<boolean> {
  try {
    await runBinary(binaryPath, [versionArg], { timeoutMs: 5000 });
    return true;
  } catch {
    return false;
  }
}

export async function getAvailableMuxers(
  ffmpegPath: string = process.env.FFMPEG_PATH ?? "ffmpeg",
): Promise<Set<string>> {
  try {
    const result = await runBinary(ffmpegPath, ["-hide_banner", "-muxers"], {
      timeoutMs: 10_000,
    });
    const muxers = new Set<string>();
    for (const line of result.stdout.split(/\r?\n/)) {
      const match = line.match(/^\s*[DE. ]{2,3}\s+([a-zA-Z0-9_-]+)\s/);
      if (match) muxers.add(match[1]);
    }
    return muxers;
  } catch {
    return new Set<string>();
  }
}

export async function getAvailableEncoders(
  ffmpegPath: string = process.env.FFMPEG_PATH ?? "ffmpeg",
): Promise<Set<string>> {
  try {
    const result = await runBinary(ffmpegPath, ["-hide_banner", "-encoders"], {
      timeoutMs: 10_000,
    });
    const encoders = new Set<string>();
    for (const line of result.stdout.split(/\r?\n/)) {
      const match = line.match(/^\s*[A-Z.]{6}\s+([a-zA-Z0-9_-]+)\s/);
      if (match) encoders.add(match[1]);
    }
    return encoders;
  } catch {
    return new Set<string>();
  }
}

export async function getAvailableFilters(
  ffmpegPath: string = process.env.FFMPEG_PATH ?? "ffmpeg",
): Promise<Set<string>> {
  try {
    const result = await runBinary(ffmpegPath, ["-hide_banner", "-filters"], {
      timeoutMs: 10_000,
    });
    const filters = new Set<string>();
    for (const line of result.stdout.split(/\r?\n/)) {
      const match = line.match(/^\s*[TSC.]{3}\s+([a-zA-Z0-9_-]+)\s/);
      if (match) filters.add(match[1]);
    }
    return filters;
  } catch {
    return new Set<string>();
  }
}
