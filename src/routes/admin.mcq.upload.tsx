import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { SUBJECTS } from "@/data/mockTestData";
import { supabase } from "@/integrations/supabase/client";
import {
  startMcqExtraction,
  getExtractionJob,
  processMcqExtractionJob,
  extractMcqsFromText,
} from "@/server/mcq.functions";
import { toast } from "sonner";
import { Upload, Loader2, FileCheck2, AlertCircle, ClipboardPaste } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/admin/mcq/upload")({
  component: UploadPage,
});

type JobStatus = "queued" | "processing" | "completed" | "failed";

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
  const [showManual, setShowManual] = useState(false);
  const [manualText, setManualText] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  // Drive the job: each tick, ask the server to process the next chunk.
  // The server function returns the latest job state, so a single round-trip
  // both advances the work AND refreshes the UI. No more passive "queued".
  useEffect(() => {
    if (!jobId || !session) return;
    if (jobStatus === "completed" || jobStatus === "failed") return;

    let cancelled = false;
    let inFlight = false;

    async function tick() {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const isTerminal = (s: string) =>
          s === "completed" || s === "failed" || s === "timed_out" || s === "cancelled";
        // Advance one chunk (also returns refreshed job).
        const res = await processMcqExtractionJob({
          data: { jobId: jobId! },
          headers: { Authorization: `Bearer ${session!.access_token}` },
        } as any);
        const j = res.job;
        if (cancelled) return;
        setJobStatus(j.status as JobStatus);
        setJobInserted(j.inserted_count ?? 0);
        if (j.status !== "failed") setJobError(j.error_message ?? null);

        if (j.status === "completed") {
          setBusy(false);
          toast.success(`${j.inserted_count} MCQs extracted. Head to Review to approve.`);
        } else if (isTerminal(j.status)) {
          setBusy(false);
          setJobError(j.error_message ?? "Extraction failed");
          toast.error(j.error_message ?? "Extraction failed");
        }
      } catch (e: any) {
        console.error("Process tick failed:", e);
        // Fall back to a passive read so the UI still updates.
        try {
          const res = await getExtractionJob({
            data: { jobId: jobId! },
            headers: { Authorization: `Bearer ${session!.access_token}` },
          } as any);
          const j = res.job;
          if (!cancelled) {
            setJobStatus(j.status as JobStatus);
            setJobInserted(j.inserted_count ?? 0);
            setJobError(j.error_message ?? null);
          }
        } catch (err) {
          console.error("Status fallback failed:", err);
        }
      } finally {
        inFlight = false;
      }
    }

    tick();
    pollRef.current = setInterval(tick, 2500);
    return () => {
      cancelled = true;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [jobId, jobStatus, session]);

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
    setBusy(true);
    setJobId(null);
    setJobStatus(null);
    setJobInserted(0);
    setJobError(null);
    try {
      const path = `${subjectId}/${paperId}/${chapterId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: upErr } = await supabase.storage.from("mcq-sources").upload(path, file, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (upErr) throw new Error("Upload failed: " + upErr.message);

      const res = await startMcqExtraction({
        data: { storagePath: path, subjectId, paperId, chapterId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);

      setJobId(res.jobId);
      setJobStatus("queued");
      toast.message("Extraction started. This runs in the background — you can wait here or come back later.");
    } catch (e: any) {
      console.error(e);
      setBusy(false);
      toast.error(e?.message ?? "Failed to start extraction");
    }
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
      // Hide the previous failed-job banner so the success message stands out.
      setJobStatus(null);
      setJobError(null);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Manual extraction failed");
    } finally {
      setManualBusy(false);
    }
  }

  const isRetrying =
    (jobStatus === "processing" || jobStatus === "queued") &&
    !!jobError &&
    /retry|busy|503|502|504/i.test(jobError);

  const statusLabel = (() => {
    if (isRetrying) return `⏳ Retrying… Gemini server is busy. ${jobError}`;
    if (jobStatus === "queued") return "Queued — preparing to extract…";
    if (jobStatus === "processing")
      return jobInserted > 0
        ? `Inserting MCQs… ${jobInserted} saved so far.`
        : "Gemini is reading the PDF and extracting MCQs…";
    if (jobStatus === "completed") return `Done — inserted ${jobInserted} MCQs.`;
    if (jobStatus === "failed") return jobError ?? "Extraction failed";
    return null;
  })();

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
              {jobStatus === "processing" || jobStatus === "queued"
                ? "Processing with Gemini…"
                : "Starting…"}
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Upload & Extract
            </>
          )}
        </button>

        {statusLabel && jobStatus !== "completed" && jobStatus !== "failed" && (
          <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-[14px] text-foreground">
            <div className="flex items-start gap-2">
              <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-muted-foreground" />
              <div className="flex-1">
                <div className="font-medium">{statusLabel}</div>
                <div className="mt-1 text-[12px] text-muted-foreground">
                  Job&nbsp;ID: <code className="font-mono">{jobId?.slice(0, 8)}</code> · Safe to leave this page open;
                  it polls every few seconds.
                </div>
              </div>
            </div>
            {/* Progress bar — indeterminate while reading PDF, then fills as rows insert */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              {jobInserted > 0 ? (
                <div
                  className="h-full rounded-full bg-brand transition-all duration-500"
                  style={{ width: `${Math.min(100, (jobInserted / Math.max(jobInserted + 25, 50)) * 100)}%` }}
                />
              ) : (
                <div className="h-full w-1/3 animate-pulse rounded-full bg-brand/60" />
              )}
            </div>
            {jobInserted > 0 && (
              <div className="text-right text-[12px] font-medium text-foreground">
                {jobInserted} MCQs saved
              </div>
            )}
          </div>
        )}

        {jobStatus === "completed" && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-[14px] text-emerald-800 dark:text-emerald-300">
            <FileCheck2 className="mt-0.5 h-4 w-4" />
            <div>
              Inserted <strong>{jobInserted}</strong> MCQs. Head over to{" "}
              <a className="underline" href="/admin/mcq/review">Review</a> to approve them.
            </div>
          </div>
        )}

        {jobStatus === "failed" && (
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
