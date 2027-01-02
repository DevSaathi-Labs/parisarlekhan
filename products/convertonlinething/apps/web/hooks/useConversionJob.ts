"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AddImageToMp3Options,
  JobPublicRecord,
  JobStage,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobEventsUrl,
  getJobStatus,
  submitConversionJob,
} from "@/lib/api-client";

export interface UseConversionJobState {
  isWorking: boolean;
  stage: JobStage;
  percent: number;
  message: string;
  job: JobPublicRecord | null;
  error: string | null;
  start: (audioFile: File, imageFile: File, options: AddImageToMp3Options) => Promise<void>;
  cancel: () => Promise<void>;
  reset: () => void;
}

export function useConversionJob(): UseConversionJobState {
  const [isWorking, setIsWorking] = useState(false);
  const [stage, setStage] = useState<JobStage>("file-selection");
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState("");
  const [job, setJob] = useState<JobPublicRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const closeStreams = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      closeStreams();
      abortRef.current?.abort();
    };
  }, [closeStreams]);

  const reset = useCallback(() => {
    closeStreams();
    abortRef.current?.abort();
    abortRef.current = null;
    activeJobIdRef.current = null;
    terminalRef.current = false;
    setIsWorking(false);
    setStage("file-selection");
    setPercent(0);
    setMessage("");
    setJob(null);
    setError(null);
  }, [closeStreams]);

  const cancel = useCallback(async () => {
    terminalRef.current = true;
    abortRef.current?.abort();
    closeStreams();
    const jobId = activeJobIdRef.current;
    const token = downloadTokenRef.current;
    activeJobIdRef.current = null;
    downloadTokenRef.current = undefined;
    if (jobId) {
      try {
        await deleteJob(jobId, token);
      } catch {
        // Ignore cleanup errors on cancel.
      }
    }
    setIsWorking(false);
    setStage("cancelled");
    setPercent(0);
    setMessage("Conversion cancelled and temporary files removed.");
  }, [closeStreams]);

  const start = useCallback(
    async (audioFile: File, imageFile: File, options: AddImageToMp3Options) => {
      closeStreams();
      terminalRef.current = false;
      setError(null);
      setJob(null);
      setIsWorking(true);
      setStage("uploading");
      setPercent(0);
      setMessage("Uploading files to processor...");

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const created = await submitConversionJob(
          audioFile,
          imageFile,
          options,
          (uploadPct) => {
            setPercent(uploadPct);
            setMessage(
              uploadPct < 100
                ? `Uploading files... ${uploadPct}%`
                : "Upload complete. Preparing media...",
            );
          },
          controller.signal,
        );

        activeJobIdRef.current = created.id;
        downloadTokenRef.current = created.downloadToken;
        setJob(created);
        setStage("preparing");
        setPercent(created.progress.percent);
        setMessage(created.progress.message);

        const es = new EventSource(getJobEventsUrl(created.id));
        eventSourceRef.current = es;

        es.onmessage = async (event) => {
          if (terminalRef.current) return;
          try {
            const payload = JSON.parse(event.data) as {
              status: string;
              progress: { percent: number; stage: JobStage; message: string };
              done?: boolean;
            };
            setStage(payload.progress.stage);
            setPercent((prev) => (payload.done ? payload.progress.percent : Math.max(prev, payload.progress.percent)));
            setMessage(payload.progress.message);

            if (payload.done) {
              terminalRef.current = true;
              closeStreams();
              const finalJob = await getJobStatus(created.id);
              setJob({ ...finalJob, downloadToken: downloadTokenRef.current });
              setIsWorking(false);
              if (finalJob.status === "failed") {
                setError(finalJob.error ?? "Conversion failed. Please try again.");
                setStage("failed");
              } else if (finalJob.status === "completed") {
                setStage("completed");
              }
            }
          } catch {
            // Keep listening for subsequent SSE updates.
          }
        };

        const startPollingFallback = (jobId: string) => {
          if (pollTimerRef.current !== null || terminalRef.current) return;
          pollTimerRef.current = window.setInterval(async () => {
            if (terminalRef.current) {
              closeStreams();
              return;
            }
            try {
              const latest = await getJobStatus(jobId);
              if (terminalRef.current) return;
              setJob({ ...latest, downloadToken: downloadTokenRef.current });
              setStage(latest.progress.stage);
              setPercent((prev) => Math.max(prev, latest.progress.percent));
              setMessage(latest.progress.message);
              if (
                latest.status === "completed" ||
                latest.status === "failed" ||
                latest.status === "cancelled"
              ) {
                terminalRef.current = true;
                closeStreams();
                setIsWorking(false);
                if (latest.status === "failed") {
                  setError(latest.error ?? "Conversion failed.");
                }
              }
            } catch (err) {
              terminalRef.current = true;
              closeStreams();
              setIsWorking(false);
              setStage("failed");
              setError(
                err instanceof Error ? err.message : "Lost connection to processing service.",
              );
            }
          }, 1500);
        };

        es.onerror = async () => {
          if (eventSourceRef.current) {
            eventSourceRef.current.close();
            eventSourceRef.current = null;
          }
          if (terminalRef.current) return;
          startPollingFallback(created.id);
        };
      } catch (err) {
        setIsWorking(false);
        setStage("failed");
        setError(err instanceof Error ? err.message : "Upload failed.");
      }
    },
    [closeStreams],
  );

  return { isWorking, stage, percent, message, job, error, start, cancel, reset };
}
