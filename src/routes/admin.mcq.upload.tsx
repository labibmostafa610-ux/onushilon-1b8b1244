import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SUBJECTS } from "@/data/mockTestData";
// MCQ-source PDF upload targets the Lovable Cloud storage bucket since the
// MCQ extraction pipeline runs there. Admin gate is enforced separately by
// RequireAdmin which validates against the personal Supabase user role.
import { supabaseLovable as supabase } from "@/integrations/supabase/lovable-cloud";
import {
  startMcqExtraction,
  getExtractionJob,
  processMcqExtractionJob,
  cancelMcqExtractionJob,
  restartMcqExtractionJob,
  extractMcqsFromText,
} from "@/server/mcq.functions";
import { toast } from "sonner";
import {
  Upload,
  Loader2,
  FileCheck2,
  AlertCircle,
  ClipboardPaste,
  XCircle,
  RotateCcw,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/admin/mcq/upload")({
  component: UploadPage,
});

type JobStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"
  | "timed_out";

type LogEntry = { ts: number; message: string; tone: "info" | "success" | "error" };

type ExtractionJobSnapshot = {
  id: string;
  status: JobStatus;
  inserted_count: number | null;
  progress_pct: number | null;
  progress_stage: string | null;
  progress_message: string | null;
  error_message: string | null;
};

const CHUNK_REQUEST_TIMEOUT_MS = 10 * 60 * 1000;

function UploadPage() {
  const { session } = useAuth();
  const [subjectId, setSubjectId] = useState(SUBJECTS[0].id);
  const subject = useMemo(() => SUBJECTS.find((s) => s.id === subjectId)!, [subjectId]);
  const [paperId, setPaperId] = useState(subject.papers[0].id);
  const paper = useMemo(() => subject.papers.find((p) => p.id === paperId) ?? subject.papers[0], [subject, paperId]);
  const [chapterId, setChapterId] = useState(paper.chapters[0].id);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [jobInserted, setJobInserted] = useState(0);
  const [jobError, setJobError] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState<string | null>(null);
  const [progressMessage, setProgressMessage] = useState<string | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [cancelling, setCancelling] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [manualText, setManualText] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const workerRef = useRef(false);
  const lastStageRef = useRef<string | null>(null);
  const terminalNoticeRef = useRef<JobStatus | null>(null);

  const pushLog = useCallback((message: string, tone: LogEntry["tone"] = "info") => {
    setLog((prev) => {
      if (prev.length && prev[prev.length - 1].message === message) return prev;
      const next = [...prev, { ts: Date.now(), message, tone }];
      return next.length > 60 ? next.slice(-60) : next;
    });
  }, []);

  const applyJobState = useCallback(
    (job: ExtractionJobSnapshot) => {
      setJobStatus(job.status);
      setJobInserted(job.inserted_count ?? 0);
      setProgressPct(job.progress_pct ?? 0);
      setProgressStage(job.progress_stage ?? null);
      setProgressMessage(job.progress_message ?? null);
      setBusy(job.status === "queued" || job.status === "processing");

      if (job.status !== "failed" && job.status !== "timed_out") {
        setJobError(job.error_message ?? null);
      } else {
        setJobError(job.error_message ?? "Extraction failed");
      }

      if (job.progress_message && lastStageRef.current !== `${job.progress_stage}|${job.progress_message}`) {
        lastStageRef.current = `${job.progress_stage}|${job.progress_message}`;
        pushLog(job.progress_message);
      }

      if (job.status === "queued" || job.status === "processing") {
        terminalNoticeRef.current = null;
        return;
      }

      if (terminalNoticeRef.current === job.status) return;
      terminalNoticeRef.current = job.status;

      if (job.status === "completed") {
        pushLog(`✓ Done — ${job.inserted_count ?? 0} MCQs saved.`, "success");
        toast.success(`${job.inserted_count ?? 0} MCQs extracted. Head to Review to approve.`);
        return;
      }

      const message =
        job.status === "cancelled"
          ? "Extraction cancelled."
          : job.error_message ?? "Extraction failed";
      pushLog(`✗ ${message}`, "error");
      if (job.status !== "cancelled") {
        toast.error(message);
      }
    },
    [pushLog],
  );

  const resumeProcessing = useCallback(
    async (nextJobId: string) => {
      if (!session || workerRef.current) return;
      workerRef.current = true;

      let shouldContinue = false;
      try {
        const controller = new AbortController();
        const watchdog = setTimeout(() => controller.abort(), CHUNK_REQUEST_TIMEOUT_MS);
        const res = await processMcqExtractionJob({
          data: { jobId: nextJobId },
          headers: { Authorization: `Bearer ${session.access_token}` },
          signal: controller.signal,
        } as any);
        clearTimeout(watchdog);
        applyJobState(res.job as ExtractionJobSnapshot);
        shouldContinue = Boolean(res.shouldContinue);
      } catch (e: any) {
        console.error("[upload] processMcqExtractionJob failed:", e);
        const message =
          e?.name === "AbortError" || String(e?.message ?? e).toLowerCase().includes("abort")
            ? "Chunk processing hit the 10-minute safety limit. Polling will keep checking the job."
            : e?.message ?? "Failed to continue extraction";
        pushLog(`⚠ ${message}`, "error");
      } finally {
        workerRef.current = false;
      }

      if (shouldContinue) {
        window.setTimeout(() => {
          void resumeProcessing(nextJobId);
        }, 250);
      }
    },
    [applyJobState, pushLog, session],
  );

  function resetJobState() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    workerRef.current = false;
    terminalNoticeRef.current = null;
    setBusy(false);
    setJobId(null);
    setJobStatus(null);
    setJobInserted(0);
    setJobError(null);
    setProgressPct(0);
    setProgressStage(null);
    setProgressMessage(null);
    setLog([]);
    lastStageRef.current = null;
    setCancelling(false);
    setRestarting(false);
  }

  function onSubjectChange(id: string) {
    const s = SUBJECTS.find((x) => x.id === id)!;
    setSubjectId(id);
    setPaperId(s.papers[0].id);
    setChapterId(s.papers[0].chapters[0].id);
  }
  function onPaperChange(id: string) {
    const p = subject.papers.find((x) => x.id === id) ?? subject.papers[0];
    setPaperId(id);
    setChapterId(p.chapters[0].id);
  }

  // Upload returns a job id immediately. After that the UI only polls job
  // status every 5s and nudges the next chunk when needed.
  useEffect(() => {
    if (!jobId || !session) return;
    if (
      jobStatus === "completed" ||
      jobStatus === "failed" ||
      jobStatus === "cancelled" ||
      jobStatus === "timed_out"
    ) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }

    const accessToken = session.access_token;
    let cancelled = false;
    let inFlight = false;
    const nextJobId = jobId;

    async function tick() {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const controller = new AbortController();
        const watchdog = setTimeout(() => controller.abort(), 15_000);
        const res = await getExtractionJob({
          data: { jobId: nextJobId },
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        } as any);
        clearTimeout(watchdog);
        if (cancelled) return;

        const latestJob = res.job as ExtractionJobSnapshot;
        applyJobState(latestJob);
        if ((latestJob.status === "queued" || latestJob.status === "processing") && !workerRef.current) {
          void resumeProcessing(nextJobId);
        }
      } catch (e: any) {
        console.warn("[upload] status poll failed, will retry:", e?.message ?? e);
      } finally {
        inFlight = false;
      }
    }

    void tick();
    pollRef.current = setInterval(tick, 5000);
    return () => {
      cancelled = true;
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [applyJobState, jobId, jobStatus, resumeProcessing, session]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      toast.error("Pick a PDF first");
      return;
    }
    if (!session) {
      toast.error("Sign in first");
      return;
    }
    resetJobState();
    setBusy(true);
    pushLog(`Step 1 — Uploading ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB) to storage…`);
    try {
      const path = `${subjectId}/${paperId}/${chapterId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: upErr } = await supabase.storage.from("mcq-sources").upload(path, file, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (upErr) throw new Error("Upload failed: " + upErr.message);
      pushLog("Step 2 — File uploaded. Creating extraction job…", "success");

      const res = await startMcqExtraction({
        data: { storagePath: path, subjectId, paperId, chapterId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);

      setJobId(res.jobId);
      setJobStatus("queued");
      pushLog(`Step 3 — Job ${res.jobId.slice(0, 8)} created. Polling every 5s and processing in chunks…`);
      void resumeProcessing(res.jobId);
      toast.message("Extraction started. Live progress will appear below.");
    } catch (e: any) {
      console.error(e);
      setBusy(false);
      pushLog(`✗ ${e?.message ?? "Failed to start extraction"}`, "error");
      toast.error(e?.message ?? "Failed to start extraction");
    }
  }

  async function handleCancel() {
    if (!jobId || !session || cancelling) return;
    setCancelling(true);
    pushLog("Cancel requested — stopping after current chunk…");
    try {
      await cancelMcqExtractionJob({
        data: { jobId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Failed to cancel");
    } finally {
      setCancelling(false);
    }
  }

  async function handleRestart() {
    if (!jobId || !session || restarting) return;
    setRestarting(true);
    pushLog("Retry requested — resetting job and starting from chunk 0…");
    try {
      await restartMcqExtractionJob({
        data: { jobId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);
      terminalNoticeRef.current = null;
      setJobStatus("queued");
      setBusy(true);
      setJobError(null);
      void resumeProcessing(jobId);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Failed to restart");
    } finally {
      setRestarting(false);
    }
  }

  function handleReset() {
    pushLog("Reset — clearing job state from this view.", "info");
    resetJobState();
  }

  async function handleManualSubmit() {
    if (!session) {
      toast.error("Sign in first");
      return;
    }
    const text = manualText.trim();
    if (text.length < 20) {
      toast.error("Paste at least a full MCQ first");
      return;
    }
    setManualBusy(true);
    try {
      const res = await extractMcqsFromText({
        data: { text, subjectId, paperId, chapterId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);
      toast.success(`${res.inserted} MCQs saved as pending. Head to Review to approve.`);
      setManualText("");
      setShowManual(false);
      setJobStatus(null);
      setJobError(null);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Manual extraction failed");
    } finally {
      setManualBusy(false);
    }
  }

  const isActive =
    jobStatus === "queued" || jobStatus === "processing";
  const isTerminal =
    jobStatus === "completed" ||
    jobStatus === "failed" ||
    jobStatus === "cancelled" ||
    jobStatus === "timed_out";

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-foreground">Upload PDF & Extract MCQs</h1>
      <p className="mt-1 text-[14px] text-muted-foreground">
        Pick the chapter, drop a PDF (max 20&nbsp;MB), and Gemini will extract every MCQ —
        including the ব্যাখ্যা (explanation) and detailed descriptions of any diagrams — into
        the question bank as <em>pending</em> for your review. Extraction runs server-side, so
        large PDFs won't crash your browser.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Subject">
            <select
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
              value={subjectId}
              onChange={(e) => onSubjectChange(e.target.value)}
              disabled={busy}
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Paper">
            <select
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
              value={paperId}
              onChange={(e) => onPaperChange(e.target.value)}
              disabled={busy}
            >
              {subject.papers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Chapter">
            <select
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              disabled={busy}
            >
              {paper.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="PDF file">
          <label
            className={
              "flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-background px-4 py-8 text-[14px] text-muted-foreground transition-colors hover:bg-accent/30 " +
              (busy ? "pointer-events-none opacity-50" : "")
            }
          >
            <Upload className="h-4 w-4" />
            {file ? file.name : "Click to choose a PDF"}
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={busy}
            />
          </label>
        </Field>

        <button
          type="submit"
          disabled={busy || !file}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-brand px-5 py-3 text-[15px] font-semibold text-brand-foreground shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {jobStatus === "processing"
                ? "Processing in background…"
                : jobStatus === "queued"
                ? "Queued…"
                : "Starting…"}
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Upload & Extract
            </>
          )}
        </button>

        {/* Live status panel — visible whenever a job exists */}
        {jobId && (
          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3 text-[13px] text-foreground">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                {isActive ? (
                  <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-muted-foreground" />
                ) : jobStatus === "completed" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-success" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 text-destructive" />
                )}
                <div>
                  <div className="font-medium">
                    {progressMessage ?? (jobStatus === "queued" ? "Queued — preparing to extract…" : "Working…")}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    Job&nbsp;<code className="font-mono">{jobId.slice(0, 8)}</code> ·
                    Stage: <span className="font-medium">{progressStage ?? "—"}</span> ·
                    {jobInserted} MCQs saved
                  </div>
                </div>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              {progressPct > 0 ? (
                <div
                  className="h-full rounded-full bg-brand transition-all duration-500"
                  style={{ width: `${Math.min(100, progressPct)}%` }}
                />
              ) : (
                <div className="h-full w-1/3 animate-pulse rounded-full bg-brand/60" />
              )}
            </div>

            {/* Real-time log */}
            <div className="max-h-44 overflow-y-auto rounded-md border border-border bg-background/60 p-2 font-mono text-[11px] leading-relaxed">
              {log.length === 0 ? (
                <div className="text-muted-foreground">Waiting for first update…</div>
              ) : (
                log.map((entry) => (
                  <div
                    key={entry.ts + entry.message}
                    className={
                      entry.tone === "error"
                        ? "text-destructive"
                        : entry.tone === "success"
                        ? "text-success"
                        : "text-foreground"
                    }
                  >
                    <span className="text-muted-foreground">
                      {new Date(entry.ts).toLocaleTimeString()}
                    </span>{" "}
                    {entry.message}
                  </div>
                ))
              )}
            </div>

            {/* Cancel + Reset controls */}
            <div className="flex flex-wrap gap-2">
              {isActive && (
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-[12px] font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {cancelling ? "Cancelling…" : "Cancel job"}
                </button>
              )}
              {(isTerminal || jobStatus === "queued") && (
                <button
                  type="button"
                  onClick={handleRestart}
                  disabled={restarting}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-accent/40 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {restarting ? "Restarting…" : "Force restart"}
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-accent/40"
              >
                Reset view
              </button>
            </div>
          </div>
        )}

        {jobStatus === "completed" && (
          <div className="flex items-start gap-2 rounded-xl border border-success/40 bg-success/10 p-3 text-[14px] text-foreground">
            <FileCheck2 className="mt-0.5 h-4 w-4 text-success" />
            <div>
              Inserted <strong>{jobInserted}</strong> MCQs. Head over to{" "}
              <a className="underline" href="/admin/mcq/review">Review</a> to approve them.
            </div>
          </div>
        )}

        {(jobStatus === "failed" || jobStatus === "timed_out") && (
          <div className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-[14px] text-destructive">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4" />
              <div className="flex-1">{jobError ?? "Extraction failed"}</div>
            </div>
            {!showManual && (
              <button
                type="button"
                onClick={() => setShowManual(true)}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] font-medium text-foreground hover:bg-accent/40"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Paste MCQ text manually instead
              </button>
            )}
          </div>
        )}
      </form>

      {/* Manual paste fallback — saves credits when the PDF flow fails */}
      {showManual && (
        <div className="mt-6 space-y-3 rounded-2xl border border-border bg-card p-5">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Manual paste fallback</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Copy the MCQs from the PDF and paste below. Gemini will format only this text into
              structured questions and save them as <em>pending</em> for your review. Goes to the
              same chapter selected above.
            </p>
          </div>
          <Textarea
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={"১. সরণ ভেক্টর কোনটি?\n(ক) ভর\n(খ) সময়\n(গ) দূরত্ব\n(ঘ) বেগ\nউত্তর: ঘ\nব্যাখ্যা: …"}
            rows={10}
            disabled={manualBusy}
            className="font-mono text-[13px]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-muted-foreground">
              {manualText.length.toLocaleString()} chars · max 50,000
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowManual(false);
                  setManualText("");
                }}
                disabled={manualBusy}
                className="rounded-full border border-border px-4 py-2 text-[13px] font-medium text-foreground hover:bg-accent/40 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleManualSubmit}
                disabled={manualBusy || manualText.trim().length < 20}
                className="flex items-center gap-2 rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {manualBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing with Gemini…
                  </>
                ) : (
                  <>
                    <ClipboardPaste className="h-4 w-4" />
                    Extract from text
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
