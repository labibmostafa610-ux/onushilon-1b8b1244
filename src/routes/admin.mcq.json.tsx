import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SUBJECTS } from "@/data/mockTestData";
import { bulkInsertMcqsJson } from "@/server/mcq.functions";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Loader2, Code2, CheckCircle2, AlertCircle } from "lucide-react";

export const Route = createFileRoute("/admin/mcq/json")({
  head: () => ({ meta: [{ title: "JSON Bulk Upload — Admin" }] }),
  component: JsonUploadPage,
});

const SAMPLE_JSON = `[
  {
    "question": "নিউটনের গতির দ্বিতীয় সূত্র কোনটি?",
    "options": [
      "F = ma",
      "F = mv",
      "F = m/a",
      "F = a/m"
    ],
    "correctIndex": 0,
    "explanation": "বলের মান ভর ও ত্বরণের গুণফলের সমান।"
  }
]`;

function JsonUploadPage() {
  const [subjectId, setSubjectId] = useState(SUBJECTS[0].id);
  const subject = useMemo(() => SUBJECTS.find((s) => s.id === subjectId)!, [subjectId]);
  const [paperId, setPaperId] = useState(subject.papers[0].id);
  const paper = useMemo(
    () => subject.papers.find((p) => p.id === paperId) ?? subject.papers[0],
    [subject, paperId],
  );
  const [chapterId, setChapterId] = useState(paper.chapters[0].id);
  const [jsonText, setJsonText] = useState("");
  const [autoApprove, setAutoApprove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    inserted: number;
    skipped: number;
    errors: { index: number; reason: string }[];
  } | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Reset child selections when parent changes
  function onSubjectChange(id: string) {
    setSubjectId(id);
    const s = SUBJECTS.find((x) => x.id === id)!;
    setPaperId(s.papers[0].id);
    setChapterId(s.papers[0].chapters[0].id);
  }
  function onPaperChange(id: string) {
    setPaperId(id);
    const p = subject.papers.find((x) => x.id === id) ?? subject.papers[0];
    setChapterId(p.chapters[0].id);
  }

  async function handleSubmit() {
    setParseError(null);
    setResult(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e: any) {
      setParseError("Invalid JSON: " + (e?.message ?? "could not parse"));
      return;
    }
    // Accept either an array, or an object with a `questions` array.
    let items: unknown[] = [];
    if (Array.isArray(parsed)) items = parsed;
    else if (parsed && typeof parsed === "object" && Array.isArray((parsed as any).questions)) {
      items = (parsed as any).questions;
    } else {
      setParseError("JSON must be an array of MCQs, or an object like { \"questions\": [...] }.");
      return;
    }
    if (items.length === 0) {
      setParseError("The JSON array is empty.");
      return;
    }

    setBusy(true);
    try {
      const res = await bulkInsertMcqsJson({
        data: {
          subjectId,
          paperId,
          chapterId,
          items: items as any,
          autoApprove,
        },
      });
      setResult(res);
      toast.success(`${res.inserted} MCQ${res.inserted === 1 ? "" : "s"} saved`);
      if (res.inserted > 0) setJsonText("");
    } catch (e: any) {
      const msg = e?.message ?? "Failed to insert MCQs";
      setParseError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-[20px] font-bold text-foreground">
          <Code2 className="h-5 w-5 text-brand" />
          JSON Bulk Upload
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Paste a JSON array of MCQs and insert them directly into the question bank — no AI, no
          credits used.
        </p>
      </div>

      {/* Scope selectors */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Subject">
          <select
            value={subjectId}
            onChange={(e) => onSubjectChange(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-[14px]"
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
            value={paperId}
            onChange={(e) => onPaperChange(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-[14px]"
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
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-[14px]"
          >
            {paper.chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Schema hint */}
      <details className="rounded-xl border border-border bg-card p-3 text-[13px]">
        <summary className="cursor-pointer font-semibold text-foreground">
          Expected JSON format
        </summary>
        <div className="mt-2 space-y-2 text-muted-foreground">
          <p>
            Provide an array of MCQ objects. Each item needs <code>question</code>, exactly 4{" "}
            <code>options</code>, and <code>correctIndex</code> (0–3). <code>explanation</code> and{" "}
            <code>imageDescription</code> are optional. Subject/Paper/Chapter come from the
            selectors above unless you set them per-item.
          </p>
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-[12px] text-foreground">
{SAMPLE_JSON}
          </pre>
          <button
            type="button"
            onClick={() => setJsonText(SAMPLE_JSON)}
            className="rounded-md border border-border px-2 py-1 text-[12px] hover:bg-accent/40"
          >
            Load sample
          </button>
        </div>
      </details>

      {/* JSON paste */}
      <div>
        <label className="mb-1 block text-[13px] font-semibold text-foreground">
          MCQs JSON
        </label>
        <Textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          placeholder='[ { "question": "...", "options": ["...","...","...","..."], "correctIndex": 0 } ]'
          className="min-h-[280px] font-mono text-[12px]"
          spellCheck={false}
        />
      </div>

      <label className="flex items-center gap-2 text-[13px] text-foreground">
        <input
          type="checkbox"
          checked={autoApprove}
          onChange={(e) => setAutoApprove(e.target.checked)}
          className="h-4 w-4 rounded border-input"
        />
        Auto-approve (skip review queue)
      </label>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={busy || !jsonText.trim()}
          onClick={handleSubmit}
          className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2 text-[14px] font-semibold text-brand-foreground disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
          {busy ? "Saving…" : "Insert MCQs"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setJsonText("");
            setResult(null);
            setParseError(null);
          }}
          className="rounded-full border border-border px-4 py-2 text-[14px] text-muted-foreground hover:bg-accent/40"
        >
          Clear
        </button>
      </div>

      {parseError && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-[13px] text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-[13px] text-emerald-700 dark:text-emerald-400">
          <p className="font-semibold">
            ✅ Inserted {result.inserted} MCQ{result.inserted === 1 ? "" : "s"}
            {autoApprove ? " (auto-approved)" : " (pending review)"}.
          </p>
          {result.skipped > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer">Skipped {result.skipped} invalid item(s)</summary>
              <ul className="mt-1 list-disc pl-5">
                {result.errors.slice(0, 20).map((e) => (
                  <li key={e.index}>
                    #{e.index}: {e.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
