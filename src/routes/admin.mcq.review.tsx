import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SUBJECTS } from "@/data/mockTestData";
import { listMcqs, setMcqStatus, updateMcq, deleteMcq } from "@/server/mcq.functions";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Check, X, Trash2, Pencil, Save, RefreshCw } from "lucide-react";
import { MathText } from "@/components/MathText";

export const Route = createFileRoute("/admin/mcq/review")({
  component: ReviewPage,
});

interface MCQRow {
  id: string;
  subject_id: string;
  paper_id: string;
  chapter_id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_index: number;
  explanation: string | null;
  status: "pending" | "approved" | "rejected";
  source_page: number | null;
}

function ReviewPage() {
  const { session } = useAuth();
  const [subjectId, setSubjectId] = useState<string>(SUBJECTS[0].id);
  const subject = useMemo(() => SUBJECTS.find((s) => s.id === subjectId)!, [subjectId]);
  const [paperId, setPaperId] = useState<string>(subject.papers[0].id);
  const paper = useMemo(() => subject.papers.find((p) => p.id === paperId) ?? subject.papers[0], [subject, paperId]);
  const [chapterId, setChapterId] = useState<string>("");
  const [status, setStatus] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [rows, setRows] = useState<MCQRow[]>([]);
  const [loading, setLoading] = useState(false);

  function onSubjectChange(id: string) {
    const s = SUBJECTS.find((x) => x.id === id)!;
    setSubjectId(id);
    setPaperId(s.papers[0].id);
    setChapterId("");
  }
  function onPaperChange(id: string) {
    setPaperId(id);
    setChapterId("");
  }

  async function load() {
    if (!session) return;
    setLoading(true);
    try {
      const res = await listMcqs({
        data: {
          subjectId,
          paperId,
          chapterId: chapterId || undefined,
          status,
          limit: 200,
        },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);
      setRows((res.questions as MCQRow[]) ?? []);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, subjectId, paperId, chapterId, status]);

  async function changeStatus(ids: string[], next: "approved" | "rejected" | "pending") {
    if (!session) return;
    try {
      await setMcqStatus({
        data: { ids, status: next },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);
      toast.success(`${ids.length} marked ${next}`);
      load();
    } catch (e: any) {
      toast.error(e?.message ?? "Update failed");
    }
  }

  async function remove(id: string) {
    if (!session) return;
    if (!confirm("Delete this MCQ?")) return;
    try {
      await deleteMcq({
        data: { id },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);
      toast.success("Deleted");
      setRows((r) => r.filter((x) => x.id !== id));
    } catch (e: any) {
      toast.error(e?.message ?? "Delete failed");
    }
  }

  const pendingIds = rows.filter((r) => r.status === "pending").map((r) => r.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">Review MCQs</h1>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-accent/40"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-4">
        <FilterField label="Subject">
          <select
            className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[13px]"
            value={subjectId}
            onChange={(e) => onSubjectChange(e.target.value)}
          >
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Paper">
          <select
            className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[13px]"
            value={paperId}
            onChange={(e) => onPaperChange(e.target.value)}
          >
            {subject.papers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Chapter">
          <select
            className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[13px]"
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
          >
            <option value="">— All chapters —</option>
            {paper.chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Status">
          <select
            className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[13px]"
            value={status}
            onChange={(e) => setStatus(e.target.value as any)}
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="all">All</option>
          </select>
        </FilterField>
      </div>

      {pendingIds.length > 0 && (
        <button
          onClick={() => changeStatus(pendingIds, "approved")}
          className="rounded-full bg-emerald-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-emerald-700"
        >
          Approve all {pendingIds.length} pending on this view
        </button>
      )}

      {loading ? (
        <p className="text-[13px] text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-6 text-center text-[14px] text-muted-foreground">
          No questions match these filters.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <McqCard key={row.id} row={row} onApprove={() => changeStatus([row.id], "approved")} onReject={() => changeStatus([row.id], "rejected")} onDelete={() => remove(row.id)} session={session} onSaved={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function McqCard({
  row,
  onApprove,
  onReject,
  onDelete,
  session,
  onSaved,
}: {
  row: MCQRow;
  onApprove: () => void;
  onReject: () => void;
  onDelete: () => void;
  session: any;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(row);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!session) return;
    setSaving(true);
    try {
      await updateMcq({
        data: {
          id: draft.id,
          question: draft.question,
          option_a: draft.option_a,
          option_b: draft.option_b,
          option_c: draft.option_c,
          option_d: draft.option_d,
          correct_index: draft.correct_index,
          explanation: draft.explanation ?? null,
        },
        headers: { Authorization: `Bearer ${session.access_token}` },
      } as any);
      toast.success("Saved");
      setEditing(false);
      onSaved();
    } catch (e: any) {
      toast.error(e?.message ?? "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const labels = ["ক", "খ", "গ", "ঘ"];
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={row.status}>{row.status}</Badge>
          <span className="text-[11px] text-muted-foreground">{row.chapter_id} · page {row.source_page ?? "—"}</span>
        </div>
        <div className="flex items-center gap-1">
          {!editing && (
            <>
              <IconBtn onClick={onApprove} title="Approve" tone="ok"><Check className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={onReject} title="Reject" tone="warn"><X className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={() => setEditing(true)} title="Edit"><Pencil className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={onDelete} title="Delete" tone="danger"><Trash2 className="h-3.5 w-3.5" /></IconBtn>
            </>
          )}
          {editing && (
            <IconBtn onClick={save} title="Save" tone="ok">
              {saving ? <span className="text-[10px]">…</span> : <Save className="h-3.5 w-3.5" />}
            </IconBtn>
          )}
        </div>
      </div>

      {editing ? (
        <div className="space-y-2">
          <textarea
            className="w-full rounded-md border border-border bg-background p-2 text-[14px]"
            rows={2}
            value={draft.question}
            onChange={(e) => setDraft({ ...draft, question: e.target.value })}
          />
          {(["option_a", "option_b", "option_c", "option_d"] as const).map((k, i) => (
            <div key={k} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correct-${row.id}`}
                checked={draft.correct_index === i}
                onChange={() => setDraft({ ...draft, correct_index: i })}
              />
              <span className="w-5 text-[12px] text-muted-foreground">{labels[i]}</span>
              <input
                className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-[13px]"
                value={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              />
            </div>
          ))}
          <textarea
            className="w-full rounded-md border border-border bg-background p-2 text-[12px] text-muted-foreground"
            rows={2}
            placeholder="Explanation (optional)"
            value={draft.explanation ?? ""}
            onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
          />
        </div>
      ) : (
        <div>
          <MathText as="p" className="text-[14px] font-medium text-foreground">{row.question}</MathText>
          <ul className="mt-2 space-y-1 text-[13px]">
            {[row.option_a, row.option_b, row.option_c, row.option_d].map((opt, i) => (
              <li
                key={i}
                className={
                  "rounded-md px-2 py-1 " +
                  (i === row.correct_index ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold" : "text-foreground")
                }
              >
                <span className="mr-1.5 text-muted-foreground">{labels[i]}.</span>
                <MathText>{opt}</MathText>
              </li>
            ))}
          </ul>
          {row.explanation && (
            <MathText as="p" className="mt-2 block rounded-md bg-muted p-2 text-[12px] text-muted-foreground">{row.explanation}</MathText>
          )}
        </div>
      )}
    </div>
  );
}

function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  const cls =
    tone === "approved"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
      : tone === "rejected"
        ? "bg-red-500/15 text-red-700 dark:text-red-400"
        : "bg-amber-500/15 text-amber-700 dark:text-amber-400";
  return <span className={"rounded-full px-2 py-0.5 text-[11px] font-bold " + cls}>{children}</span>;
}

function IconBtn({
  onClick,
  title,
  children,
  tone,
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
  tone?: "ok" | "warn" | "danger";
}) {
  const c =
    tone === "ok"
      ? "border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
      : tone === "warn"
        ? "border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
        : tone === "danger"
          ? "border-red-500/40 text-red-700 hover:bg-red-500/10 dark:text-red-400"
          : "border-border text-foreground hover:bg-accent/40";
  return (
    <button
      onClick={onClick}
      title={title}
      className={"inline-flex h-7 w-7 items-center justify-center rounded-full border " + c}
    >
      {children}
    </button>
  );
}
