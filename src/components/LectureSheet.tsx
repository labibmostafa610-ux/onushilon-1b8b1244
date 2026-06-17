import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import "katex/dist/katex.min.css";
import mermaid from "mermaid";
import { useServerFn } from "@tanstack/react-start";
import {
  BookOpen,
  Download,
  Loader2,
  FileText,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { generateLectureSheet } from "@/lib/lectureSheet.functions";
import { toast } from "sonner";

mermaid.initialize({ startOnLoad: false, theme: "default", securityLevel: "loose" });

/* ---------------- Mermaid renderer ---------------- */
function MermaidBlock({ code }: { code: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useMemo(() => `m-${Math.random().toString(36).slice(2, 9)}`, []);
  useEffect(() => {
    let cancelled = false;
    mermaid
      .render(id, code)
      .then(({ svg }) => {
        if (!cancelled && ref.current) ref.current.innerHTML = svg;
      })
      .catch(() => {
        if (!cancelled && ref.current)
          ref.current.innerHTML = `<pre class="text-xs text-destructive">Diagram error</pre>`;
      });
    return () => {
      cancelled = true;
    };
  }, [id, code]);
  return <div ref={ref} className="my-4 flex justify-center overflow-x-auto" />;
}

/* ---------------- Inline-SVG block (from ```svg fences) ---------------- */
function SvgBlock({ code }: { code: string }) {
  return (
    <div
      className="my-4 flex justify-center overflow-x-auto [&_svg]:max-w-full [&_svg]:h-auto"
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}

/* ---------------- Markdown components map ---------------- */
const mdComponents = {
  code({ inline, className, children, ...props }: any) {
    const lang = /language-(\w+)/.exec(className || "")?.[1];
    const raw = String(children ?? "").replace(/\n$/, "");
    if (!inline && lang === "mermaid") return <MermaidBlock code={raw} />;
    if (!inline && lang === "svg") return <SvgBlock code={raw} />;
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
};

function MarkdownPage({ md }: { md: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]}
      rehypePlugins={[rehypeRaw, rehypeKatex]}
      components={mdComponents}
    >
      {md}
    </ReactMarkdown>
  );
}

/* ---------------- Page splitter ---------------- */
function splitPages(md: string): string[] {
  const parts = md
    .split(/^\s*<!--\s*PAGE\s*-->\s*$/im)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length ? parts : [md];
}

/* ---------------- Main component ---------------- */
export function LectureSheet({
  subjects,
  chaptersBySubject,
}: {
  subjects: string[];
  chaptersBySubject: Record<string, string[]>;
}) {
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [loading, setLoading] = useState(false);
  const [markdown, setMarkdown] = useState<string>("");
  const [pageIdx, setPageIdx] = useState(0);
  const fetchSheet = useServerFn(generateLectureSheet);

  const chapters = subject ? (chaptersBySubject[subject] ?? []) : [];
  const pages = useMemo(() => splitPages(markdown), [markdown]);

  async function onView() {
    if (!subject || !chapter) {
      toast.error("বিষয় ও অধ্যায় নির্বাচন করো");
      return;
    }
    setLoading(true);
    setMarkdown("");
    setPageIdx(0);
    try {
      const res = await fetchSheet({ data: { subject, chapter } });
      setMarkdown(res.markdown);
      toast.success("লেকচার শিট প্রস্তুত");
    } catch (e: any) {
      toast.error(e?.message ?? "শিট তৈরি করা যায়নি");
    } finally {
      setLoading(false);
    }
  }

  async function downloadPDF() {
    if (!markdown) return;
    // Grab fully-rendered HTML of every page (render hidden full doc first)
    const fullEl = document.getElementById("lecture-sheet-full-print");
    if (!fullEl) {
      toast.error("শিট প্রস্তুত নয়");
      return;
    }
    const win = window.open("", "_blank", "width=900,height=1000");
    if (!win) {
      toast.error("পপ-আপ ব্লক করা — অনুমতি দাও");
      return;
    }
    const katexHref =
      "https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css";
    win.document.write(`<!doctype html><html><head><meta charset="utf-8">
<title>${chapter} — লেকচার শিট</title>
<link rel="stylesheet" href="${katexHref}">
<style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: 'SolaimanLipi','Hind Siliguri',system-ui,sans-serif; color:#111; line-height:1.7; font-size:12pt; }
  .sheet-page { page-break-after: always; padding-bottom: 8mm; }
  .sheet-page:last-child { page-break-after: auto; }
  h1 { font-size: 22pt; border-bottom:2px solid #111; padding-bottom:8px; margin:0 0 14px; }
  h2 { font-size: 16pt; margin-top: 20px; color:#0f172a; border-left:4px solid #2563eb; padding-left:10px; }
  h3 { font-size: 13pt; margin-top: 14px; color:#1e293b; }
  p,li { font-size: 12pt; }
  ul,ol { padding-left: 22px; }
  li { margin: 4px 0; }
  strong { color: #0f172a; }
  table { border-collapse: collapse; width:100%; margin: 10px 0; }
  th,td { border:1px solid #cbd5e1; padding:6px 10px; text-align:left; }
  th { background:#f1f5f9; }
  code { background:#f1f5f9; padding:2px 5px; border-radius:4px; font-size:11pt; }
  blockquote { border-left:3px solid #94a3b8; padding-left:12px; color:#475569; }
  svg { max-width:100%; height:auto; }
</style></head><body>${fullEl.innerHTML}
<script>window.onload=()=>{setTimeout(()=>window.print(),500);}</script>
</body></html>`);
    win.document.close();
  }

  const canPrev = pageIdx > 0;
  const canNext = pageIdx < pages.length - 1;

  return (
    <div className="space-y-5">
      {/* Selector card */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-foreground">লেকচার শিট</h3>
            <p className="text-[12px] text-muted-foreground">
              অধ্যায় বেছে নাও — মাল্টি-পেজ প্রিমিয়াম শিট পাও
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-foreground">বিষয়</Label>
            <Select
              value={subject}
              onValueChange={(v) => {
                setSubject(v);
                setChapter("");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="বিষয় বেছে নাও" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-foreground">অধ্যায়</Label>
            <Select value={chapter} onValueChange={setChapter} disabled={!subject}>
              <SelectTrigger>
                <SelectValue placeholder={subject ? "অধ্যায় বেছে নাও" : "আগে বিষয়"} />
              </SelectTrigger>
              <SelectContent>
                {chapters.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          onClick={onView}
          disabled={loading}
          className="mt-4 w-full gap-2 shadow-sm hover:-translate-y-[1px]"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              শিট প্রস্তুত হচ্ছে…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              লেকচার শিট তৈরি করুন
            </>
          )}
        </Button>
      </section>

      {/* Viewer */}
      {(loading || markdown) && (
        <section className="rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  প্রিমিয়াম লেকচার শিট
                </p>
                <p className="truncate text-[14px] font-semibold text-foreground">
                  {chapter || "—"}
                </p>
              </div>
            </div>
            <Button
              onClick={downloadPDF}
              disabled={!markdown}
              size="sm"
              variant="outline"
              className="gap-1.5"
            >
              <Download className="h-4 w-4" />
              PDF ডাউনলোড
            </Button>
          </div>

          {loading && !markdown ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-4 text-[13px]">শিক্ষাবিদরা তোমার জন্য শিট সাজাচ্ছেন…</p>
            </div>
          ) : (
            <>
              {/* Visible paginated page */}
              <div className="bg-muted/40 px-3 py-5 sm:px-6">
                <div className="mx-auto max-w-3xl rounded-xl border border-border bg-white text-slate-900 shadow-md dark:bg-slate-50 dark:text-slate-900">
                  <div className="lecture-sheet-prose px-6 py-8 sm:px-10 sm:py-10">
                    <MarkdownPage md={pages[pageIdx] ?? ""} />
                  </div>
                </div>
              </div>

              {/* Pager */}
              <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                  disabled={!canPrev}
                  className="gap-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                  পূর্ববর্তী
                </Button>
                <span className="text-[12px] text-muted-foreground">
                  পেজ {pageIdx + 1} / {pages.length}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPageIdx((i) => Math.min(pages.length - 1, i + 1))
                  }
                  disabled={!canNext}
                  className="gap-1"
                >
                  পরবর্তী
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              {/* Hidden full document for PDF export — all pages rendered */}
              <div
                id="lecture-sheet-full-print"
                className="lecture-sheet-prose"
                style={{ position: "absolute", left: "-99999px", top: 0, width: "210mm" }}
                aria-hidden
              >
                {pages.map((p, i) => (
                  <div key={i} className="sheet-page">
                    <MarkdownPage md={p} />
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
