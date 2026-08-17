import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listAiCache,
  deleteAiCacheRow,
  getAiCacheRow,
  type AiCacheRow,
  type CachedRowDetail,
} from "@/lib/aiCacheAdmin.functions";
import { SCIENCE_SUBJECTS } from "@/data/scienceCatalog";
import { MathText } from "@/components/MathText";
import { BulkGenerationConsole } from "@/components/BulkGenerationConsole";
import { PRACTICE_SUBJECTS, type AdmissionType } from "@/lib/onushilon.functions";
import { Database, Trash2, Eye, X, RefreshCw, Copy, ChevronDown, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/admin/ai-cache")({
  component: AiCacheManager,
});

type TopTab = "academic" | "admission";
type AdmissionTab = AdmissionType;
const ADMISSION_TYPES: AdmissionTab[] = ["varsity", "medical", "engineering"];

function getAdmissionTypeFromCacheKey(row: AiCacheRow): AdmissionTab | null {
  if (row.segment !== "admission") return null;
  const [kind, type] = row.chapter_id.split(":");
  if (kind !== "practice" && kind !== "mock") return null;
  return ADMISSION_TYPES.includes(type as AdmissionTab) ? (type as AdmissionTab) : null;
}

function countAdmissionCache(
  rowMap: Map<string, AiCacheRow>,
  type: AdmissionTab,
  kind?: "practice" | "mock",
) {
  let total = 0;
  rowMap.forEach((row) => {
    if (getAdmissionTypeFromCacheKey(row) !== type) return;
    if (kind && !row.chapter_id.startsWith(`${kind}:${type}:`)) return;
    total += row.question_count;
  });
  return total;
}

function AiCacheManager() {
  const list = useServerFn(listAiCache);
  const qc = useQueryClient();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["ai-cache-list"],
    queryFn: () => list(),
  });

  const [tab, setTab] = useState<TopTab>("academic");
  const [admissionTab, setAdmissionTab] = useState<AdmissionTab>("varsity");
  const [didAutoSelectAdmission, setDidAutoSelectAdmission] = useState(false);
  const [viewing, setViewing] = useState<{ chapter_id: string; segment: string } | null>(null);

  const rowMap = useMemo(() => {
    const m = new Map<string, AiCacheRow>();
    (data ?? []).forEach((r) => m.set(`${r.segment}::${r.chapter_id}`, r));
    return m;
  }, [data]);

  const admissionCounts = useMemo(
    () =>
      ADMISSION_TYPES.reduce(
        (acc, type) => ({ ...acc, [type]: countAdmissionCache(rowMap, type) }),
        {} as Record<AdmissionTab, number>,
      ),
    [rowMap],
  );

  useEffect(() => {
    if (tab !== "admission" || didAutoSelectAdmission) return;
    if (admissionCounts[admissionTab] > 0) {
      setDidAutoSelectAdmission(true);
      return;
    }
    const best = ADMISSION_TYPES.reduce((top, type) =>
      admissionCounts[type] > admissionCounts[top] ? type : top,
    );
    if (admissionCounts[best] > 0) setAdmissionTab(best);
    if (Object.values(admissionCounts).some((count) => count > 0)) setDidAutoSelectAdmission(true);
  }, [admissionCounts, admissionTab, didAutoSelectAdmission, tab]);

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/15 text-brand">
            <Database className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-[17px] font-bold text-foreground">AI Cache Manager</h1>
            <p className="text-[12px] text-muted-foreground">
              Browse and clear cached Gemini question packs · {data?.length ?? 0} rows
            </p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-accent/40 disabled:opacity-50"
        >
          <RefreshCw className={"h-3.5 w-3.5 " + (isFetching ? "animate-spin" : "")} />
          Refresh
        </button>
      </header>

      {/* Segment tabs */}
      <div className="inline-flex rounded-2xl border border-border bg-card p-1">
        {(["academic", "admission"] as TopTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              "rounded-xl px-4 py-1.5 text-[13px] font-semibold transition " +
              (tab === t
                ? "bg-brand text-brand-foreground shadow"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            {t === "academic" ? "Academic Cache" : "Admission Cache"}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-[13px] text-destructive">
          {(error as Error).message}
        </div>
      ) : isLoading ? (
        <p className="text-[13px] text-muted-foreground">Loading cache…</p>
      ) : tab === "academic" ? (
        <AcademicView rowMap={rowMap} onView={setViewing} qc={qc} />
      ) : (
        <AdmissionView
          rowMap={rowMap}
          activeType={admissionTab}
          setActiveType={setAdmissionTab}
          counts={admissionCounts}
          onView={setViewing}
          qc={qc}
          onCacheChanged={() => refetch()}
        />

      )}

      {viewing && (
        <ViewerModal
          chapter_id={viewing.chapter_id}
          segment={viewing.segment}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

// ─── Academic ─────────────────────────────────────────────────────────────
function AcademicView({
  rowMap,
  onView,
  qc,
}: {
  rowMap: Map<string, AiCacheRow>;
  onView: (v: { chapter_id: string; segment: string }) => void;
  qc: ReturnType<typeof useQueryClient>;
}) {
  return (
    <div className="space-y-3">
      {SCIENCE_SUBJECTS.map((s) => (
        <SubjectGroup key={s.id} title={`${s.emoji} ${s.name}`}>
          {s.papers.map((p) => (
            <div key={p.id} className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {p.name}
              </p>
              <div className="space-y-1.5">
                {p.chapters.map((c) => (
                  <ChapterRow
                    key={c.id}
                    label={`${c.index}. ${c.name}`}
                    chapter_id={c.id}
                    segment="academic"
                    row={rowMap.get(`academic::${c.id}`)}
                    onView={onView}
                    qc={qc}
                  />
                ))}
              </div>
            </div>
          ))}
        </SubjectGroup>
      ))}
    </div>
  );
}

// ─── Admission ────────────────────────────────────────────────────────────
function AdmissionView({
  rowMap,
  activeType,
  setActiveType,
  counts,
  onView,
  qc,
  onCacheChanged,
}: {
  rowMap: Map<string, AiCacheRow>;
  activeType: AdmissionType;
  setActiveType: (t: AdmissionType) => void;
  counts: Record<AdmissionTab, number>;
  onView: (v: { chapter_id: string; segment: string }) => void;
  qc: ReturnType<typeof useQueryClient>;
  onCacheChanged: () => void;
}) {
  const labels: Record<AdmissionType, string> = {
    varsity: "Varsity",
    medical: "Medical",
    engineering: "Engineering",
  };

  // For each admission subject we surface two synthetic "chapters" the app
  // actually caches under: the 50-Q practice bank and the mock-test segment.
  const subjects = PRACTICE_SUBJECTS[activeType];
  const fullMockTotal = countAdmissionCache(rowMap, activeType, "mock");
  const practiceTotal = countAdmissionCache(rowMap, activeType, "practice");

  // Any admission row not matching the synthetic prefixes above (e.g. offline
  // paper chapter caches) is bucketed as "Other" per type — best-effort: we
  // can't infer admission type for arbitrary chapter IDs, so list all "other"
  // admission rows in a single collapsible group at the bottom of every tab.
  const otherRows = useMemo(() => {
    const out: AiCacheRow[] = [];
    rowMap.forEach((r) => {
      if (r.segment !== "admission") return;
      if (r.chapter_id.startsWith("practice:") || r.chapter_id.startsWith("mock:")) return;
      out.push(r);
    });
    return out;
  }, [rowMap]);

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-xl border border-border bg-card p-1">
        {ADMISSION_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setActiveType(t)}
            className={
              "flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12px] font-semibold transition " +
              (activeType === t
                ? "bg-accent text-foreground"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            <span>{labels[t]}</span>
            {counts[t] > 0 && (
              <span className="rounded-full bg-brand/15 px-1.5 py-0.5 text-[10px] font-bold text-brand">
                {counts[t]}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-bold text-foreground">{labels[activeType]} cached question bank</p>
            <p className="text-[11px] text-muted-foreground">
              Full mock cache is saved subject-wise, so a 100-question mock appears as subject segments.
            </p>
          </div>
          <div className="flex gap-2 text-[11px] font-semibold text-muted-foreground">
            <span className="rounded-full border border-border bg-background px-2.5 py-1">
              Mock {fullMockTotal}/100
            </span>
            <span className="rounded-full border border-border bg-background px-2.5 py-1">
              Practice {practiceTotal}
            </span>
          </div>
        </div>
      </div>

      {activeType === "engineering" && <BulkGenerationConsole onCacheChanged={onCacheChanged} />}


      <div className="space-y-3">
        {subjects.map((subject) => {
          const practiceKey = `practice:${activeType}:${subject}`;
          const mockKey = `mock:${activeType}:${subject}`;
          return (
            <SubjectGroup key={subject} title={subject}>
              <div className="space-y-1.5">
                <ChapterRow
                  label="Subject Practice (৫০টি)"
                  chapter_id={practiceKey}
                  segment="admission"
                  row={rowMap.get(`admission::${practiceKey}`)}
                  onView={onView}
                  qc={qc}
                />
                <ChapterRow
                  label="Mock Test Segment"
                  chapter_id={mockKey}
                  segment="admission"
                  row={rowMap.get(`admission::${mockKey}`)}
                  onView={onView}
                  qc={qc}
                />
              </div>
            </SubjectGroup>
          );
        })}

        {otherRows.length > 0 && (
          <SubjectGroup title={`Other cached chapters (${otherRows.length})`} defaultOpen={false}>
            <div className="space-y-1.5">
              {otherRows.map((r) => (
                <ChapterRow
                  key={r.chapter_id}
                  label={r.chapter_id}
                  chapter_id={r.chapter_id}
                  segment="admission"
                  row={r}
                  onView={onView}
                  qc={qc}
                />
              ))}
            </div>
          </SubjectGroup>
        )}
      </div>
    </div>
  );
}

// ─── Building blocks ──────────────────────────────────────────────────────
function SubjectGroup({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-border bg-card">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left hover:bg-accent/20"
      >
        <span className="text-[14px] font-bold text-foreground">{title}</span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        )}
      </button>
      {open && <div className="space-y-3 border-t border-border px-4 py-3">{children}</div>}
    </div>
  );
}

function ChapterRow({
  label,
  chapter_id,
  segment,
  row,
  onView,
  qc,
}: {
  label: string;
  chapter_id: string;
  segment: string;
  row: AiCacheRow | undefined;
  onView: (v: { chapter_id: string; segment: string }) => void;
  qc: ReturnType<typeof useQueryClient>;
}) {
  const del = useServerFn(deleteAiCacheRow);
  const mutation = useMutation({
    mutationFn: () => del({ data: { chapter_id, segment } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-cache-list"] }),
  });

  const cached = !!row;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/40 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-foreground">{label}</p>
        {cached ? (
          <p className="text-[11px] text-muted-foreground">
            {row!.question_count} questions ·{" "}
            {row!.updated_at ? new Date(row!.updated_at).toLocaleString() : "—"}
          </p>
        ) : (
          <p className="truncate text-[11px] text-muted-foreground/70">{chapter_id}</p>
        )}
      </div>
      {cached ? (
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            onClick={() => onView({ chapter_id, segment })}
            className="flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-accent/40"
          >
            <Eye className="h-3 w-3" /> View
          </button>
          <button
            onClick={() => {
              if (!confirm(`Clear cached questions for "${label}"?`)) return;
              mutation.mutate();
            }}
            disabled={mutation.isPending}
            className="flex items-center gap-1 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            {mutation.isPending ? "…" : "Clear"}
          </button>
        </div>
      ) : (
        <span className="shrink-0 rounded-full border border-border bg-muted px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          No AI Cache
        </span>
      )}
    </div>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────
function ViewerModal({
  chapter_id,
  segment,
  onClose,
}: {
  chapter_id: string;
  segment: string;
  onClose: () => void;
}) {
  const get = useServerFn(getAiCacheRow);
  const { data, isLoading, error } = useQuery({
    queryKey: ["ai-cache-row", segment, chapter_id],
    queryFn: () => get({ data: { chapter_id, segment } }),
  });
  const [showJson, setShowJson] = useState(false);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold text-foreground">{chapter_id}</p>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              {segment} · {data?.questions.length ?? 0} questions
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowJson((s) => !s)}
              className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-accent/40"
            >
              {showJson ? "List View" : "JSON View"}
            </button>
            {data && (
              <button
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(data.questions, null, 2));
                }}
                className="flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-accent/40"
              >
                <Copy className="h-3 w-3" /> Copy JSON
              </button>
            )}
            <button
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-accent/40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>
        <div className="flex-1 overflow-auto p-4">
          {isLoading ? (
            <p className="text-[13px] text-muted-foreground">Loading…</p>
          ) : error ? (
            <p className="text-[13px] text-destructive">{(error as Error).message}</p>
          ) : !data ? (
            <p className="text-[13px] text-muted-foreground">No data.</p>
          ) : showJson ? (
            <pre className="max-h-full overflow-auto rounded-xl border border-border bg-background p-3 text-[11px] leading-relaxed text-foreground">
              {JSON.stringify(data.questions, null, 2)}
            </pre>
          ) : (
            <QuestionList data={data} />
          )}
        </div>
      </div>
    </div>
  );
}

function QuestionList({ data }: { data: CachedRowDetail }) {
  return (
    <ol className="space-y-3">
      {data.questions.map((q, i) => (
        <li
          key={i}
          className="rounded-xl border border-border/60 bg-background/50 p-3 text-[13px] leading-relaxed"
        >
          <p className="font-semibold text-foreground">
            {i + 1}. <MathText>{q.question}</MathText>
          </p>
          <ul className="mt-2 space-y-0.5 pl-1 text-foreground/90">
            {q.options.map((opt, k) => {
              const correct = opt === q.correct_answer;
              return (
                <li
                  key={k}
                  className={
                    "text-[12px] " +
                    (correct ? "font-semibold text-emerald-500" : "text-muted-foreground")
                  }
                >
                  {["i", "ii", "iii", "iv"][k] ?? k + 1}. <MathText>{opt}</MathText>
                </li>
              );
            })}
          </ul>
          {q.explanation && (
            <p className="mt-2 rounded-lg bg-accent/20 p-2 text-[11px] text-muted-foreground">
              💡 <MathText>{q.explanation}</MathText>
            </p>
          )}

          {q.source && (
            <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground/70">
              Source · {q.source}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
