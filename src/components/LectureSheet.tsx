import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Download, Loader2, FileText, Sparkles } from "lucide-react";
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
  const fetchSheet = useServerFn(generateLectureSheet);

  const chapters = subject ? (chaptersBySubject[subject] ?? []) : [];

  async function onView() {
    if (!subject || !chapter) {
      toast.error("বিষয় ও অধ্যায় নির্বাচন করো");
      return;
    }
    setLoading(true);
    setMarkdown("");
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

  function downloadPDF() {
    if (!markdown) return;
    const win = window.open("", "_blank", "width=900,height=1000");
    if (!win) {
      toast.error("পপ-আপ ব্লক করা — অনুমতি দাও");
      return;
    }
    // Render the already-rendered DOM as HTML for the print window
    const el = document.getElementById("lecture-sheet-print");
    const html = el?.innerHTML ?? "";
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${chapter} — লেকচার শিট</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: 'SolaimanLipi', 'Hind Siliguri', system-ui, sans-serif; color: #111; line-height: 1.7; font-size: 12pt; }
  h1 { font-size: 22pt; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 18px; }
  h2 { font-size: 16pt; margin-top: 24px; color: #0f172a; border-left: 4px solid #2563eb; padding-left: 10px; }
  h3 { font-size: 13pt; margin-top: 16px; color: #1e293b; }
  p, li { font-size: 12pt; }
  ul, ol { padding-left: 22px; }
  li { margin: 4px 0; }
  strong { color: #0f172a; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
  code { background: #f1f5f9; padding: 2px 5px; border-radius: 4px; font-size: 11pt; }
  blockquote { border-left: 3px solid #94a3b8; padding-left: 12px; color: #475569; }
</style></head><body>${html}<script>window.onload=()=>{setTimeout(()=>window.print(),300);}</script></body></html>`);
    win.document.close();
  }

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
              অধ্যায় বেছে নাও — এক ক্লাসে পড়ানোর মতো প্রিমিয়াম শিট পাও
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-foreground">বিষয়</Label>
            <Select value={subject} onValueChange={(v) => { setSubject(v); setChapter(""); }}>
              <SelectTrigger><SelectValue placeholder="বিষয় বেছে নাও" /></SelectTrigger>
              <SelectContent>
                {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-foreground">অধ্যায়</Label>
            <Select value={chapter} onValueChange={setChapter} disabled={!subject}>
              <SelectTrigger><SelectValue placeholder={subject ? "অধ্যায় বেছে নাও" : "আগে বিষয়"} /></SelectTrigger>
              <SelectContent>
                {chapters.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button onClick={onView} disabled={loading} className="mt-4 w-full gap-2 shadow-sm hover:-translate-y-[1px]">
          {loading ? (<><Loader2 className="h-4 w-4 animate-spin" />শিট প্রস্তুত হচ্ছে…</>) : (<><Sparkles className="h-4 w-4" />লেকচার শিট দেখুন</>)}
        </Button>
      </section>

      {/* Viewer */}
      {(loading || markdown) && (
        <section className="rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">প্রিমিয়াম লেকচার শিট</p>
                <p className="truncate text-[14px] font-semibold text-foreground">{chapter || "—"}</p>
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

          <div className="px-5 py-6 sm:px-8 sm:py-8">
            {loading && !markdown ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="mt-4 text-[13px]">শিক্ষাবিদরা তোমার জন্য শিট সাজাচ্ছেন…</p>
              </div>
            ) : (
              <div
                id="lecture-sheet-print"
                className="lecture-sheet-prose mx-auto max-w-3xl"
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
