import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Loader2, Sparkles } from "lucide-react";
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
import { LectureSheetViewer } from "@/components/LectureSheetViewer";
import { toast } from "sonner";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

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
  const runGeminiRequest = useGeminiRequestGate();

  const chapters = subject ? (chaptersBySubject[subject] ?? []) : [];

  async function onView() {
    if (!subject || !chapter) {
      toast.error("বিষয় ও অধ্যায় নির্বাচন করো");
      return;
    }
    setLoading(true);
    setMarkdown("");
    try {
      const res: any = await runGeminiRequest(`lecture:${subject}:${chapter}`, (signal) =>
        fetchSheet({ data: { subject, chapter }, signal }),
      );
      // Be defensive: server-fn responses can be unwrapped or come in a
      // `{ result: { data } }` envelope depending on transport.
      const md: string | undefined =
        res?.markdown ??
        res?.data?.markdown ??
        res?.result?.data?.markdown ??
        (typeof res === "string" ? res : undefined);
      if (!md) {
        console.error("[LectureSheet] unexpected response", res);
        throw new Error("সার্ভার থেকে শিট পাওয়া যায়নি");
      }
      setMarkdown(md);
      toast.success("লেকচার শিট প্রস্তুত");
    } catch (e: unknown) {
      if (isGeminiAbortError(e)) return;
      console.error("[LectureSheet] error", e);
      toast.error(e instanceof Error ? e.message : "শিট তৈরি করা যায়নি");
    } finally {
      setLoading(false);
    }
  }

  if (markdown) {
    return <LectureSheetViewer title={chapter} content={markdown} onBack={() => setMarkdown("")} />;
  }

  return (
    <div className="space-y-5">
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
    </div>
  );
}
