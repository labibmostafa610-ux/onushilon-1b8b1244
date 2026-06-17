import React, { useMemo, useRef, useState } from "react";
import { ArrowLeft, Download, Loader2, CheckCircle2, Star } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface LectureSheetViewerProps {
  title: string;
  content: string;
  onBack: () => void;
}

/* ----------------------------- preprocessing ----------------------------- */

function preprocessContent(md: string) {
  let cleaned = md
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/<!--\s*COMPLETE_LECTURE_SHEET\s*-->/gi, "")
    .replace(/<!--\s*PAGE\s*-->/gi, "")
    .trim();

  cleaned = cleaned.replace(/([^\n])\s+(?=[কখগঘ]\))/g, "$1\n");

  const mcqIdx = cleaned.search(/^##\s*বহুনির্বাচনী/m);
  if (mcqIdx >= 0) {
    const before = cleaned.slice(0, mcqIdx);
    let mcqPart = cleaned.slice(mcqIdx);

    const answers: { num: string; ans: string }[] = [];
    mcqPart = mcqPart.replace(
      /\*\*(\d+)\.\*\*([\s\S]*?)(?:\n+\s*\*\*উত্তর[:：]\*\*\s*\(?\s*([^)\n]+?)\s*\)?\s*(?=\n|$))/g,
      (_m, n: string, body: string, ans: string) => {
        answers.push({ num: n, ans: ans.trim() });
        return `**${n}.**${body.trimEnd()}`;
      },
    );
    mcqPart = mcqPart.replace(/\n?\s*\*\*উত্তর[:：]\*\*\s*\([^)]+\)\s*/g, "");

    let answerKey = "";
    if (answers.length) {
      const COLS = 10;
      const header = "| " + Array(COLS).fill(" ").join(" | ") + " |";
      const sep = "|" + Array(COLS).fill(" --- ").join("|") + "|";
      const rows: string[] = [];
      for (let i = 0; i < answers.length; i += COLS) {
        const slice = answers.slice(i, i + COLS);
        while (slice.length < COLS) slice.push({ num: "", ans: "" });
        rows.push("| " + slice.map((a) => (a.num ? `**${a.num}.** ${a.ans}` : " ")).join(" | ") + " |");
      }
      answerKey = "\n\n## উত্তরমালা (Answer Key)\n\n" + [header, sep, ...rows].join("\n") + "\n";
    }

    cleaned = before + mcqPart.trimEnd() + answerKey;
  }

  return cleaned;
}

/* ------------------------------- decoration ------------------------------ */

function textFrom(children: React.ReactNode): string {
  if (typeof children === "string" || typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(textFrom).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) return textFrom(children.props.children);
  return "";
}

function goldStars(count: number, keyPrefix: string) {
  return (
    <span className="lecture-gold-stars">
      {Array.from({ length: count }).map((_, i) => (
        <Star key={`${keyPrefix}-${i}`} className="lecture-star-icon" fill="currentColor" />
      ))}
    </span>
  );
}

function decorateText(text: string) {
  return text.split(/(⭐{1,5}|★{1,5})/g).map((part, i) => {
    if (/^(⭐|★)+$/.test(part)) return goldStars(part.length, `star-${i}`);
    return part;
  });
}

function decorate(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === "string") return decorateText(child);
    if (typeof child === "number") return child;
    if (React.isValidElement<{ children?: React.ReactNode }>(child) && child.props.children) {
      return React.cloneElement(child, {}, decorate(child.props.children));
    }
    return child;
  });
}

const markdownComponents = {
  h1: ({ children }: any) => <h1 className="pdf-h1">{decorate(children)}</h1>,
  h2: ({ children }: any) => <h2 className="pdf-h2">{decorate(children)}</h2>,
  h3: ({ children }: any) => <h3 className="pdf-h3">{decorate(children)}</h3>,
  p: ({ children }: any) => <p className="pdf-p">{decorate(children)}</p>,
  li: ({ children }: any) => <li className="pdf-li">{decorate(children)}</li>,
  ul: ({ children }: any) => <ul className="pdf-ul">{children}</ul>,
  ol: ({ children }: any) => <ol className="pdf-ol">{children}</ol>,
  strong: ({ children }: any) => <strong className="pdf-strong">{decorate(children)}</strong>,
  em: ({ children }: any) => <em className="pdf-em">{decorate(children)}</em>,
  blockquote: ({ children }: any) => <blockquote className="pdf-quote">{children}</blockquote>,
  table: ({ children }: any) => <table className="pdf-table">{children}</table>,
  th: ({ children }: any) => <th>{decorate(children)}</th>,
  td: ({ children }: any) => <td>{decorate(children)}</td>,
  code: ({ inline, children }: any) => (
    <code className={inline ? "pdf-code-inline" : "pdf-code-block"}>{children}</code>
  ),
  hr: () => <hr className="pdf-hr" />,
};

/* --------------------------------- viewer -------------------------------- */

export const LectureSheetViewer: React.FC<LectureSheetViewerProps> = ({ title, content, onBack }) => {
  const processed = useMemo(() => preprocessContent(content), [content]);
  const [downloading, setDownloading] = useState(false);
  const [done, setDone] = useState(false);
  const hiddenRef = useRef<HTMLDivElement>(null);

  async function handleDirectDownload() {
    if (!hiddenRef.current || downloading) return;
    setDownloading(true);
    try {
      const html2pdf = (await import("html2pdf.js")).default;
      const filename = `${title.replace(/\s+/g, "_")}_Lecture_Sheet.pdf`;
      const opt = {
        margin: [12, 10, 14, 10] as [number, number, number, number],
        filename,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" as const },
        pagebreak: { mode: ["css", "legacy"] },
      };
      await html2pdf().from(hiddenRef.current).set(opt).save();
      setDone(true);
    } catch (err) {
      console.error("PDF export failed", err);
      alert("PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-[60vh] flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> ফিরে যান
        </button>
        <span className="text-[12px] text-muted-foreground">{title}</span>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">লেকচার শিট প্রস্তুত!</h2>
          <p className="text-[13px] text-muted-foreground">
            {title} — সম্পূর্ণ গাইড তৈরি হয়েছে। নিচের বাটনে ট্যাপ করে PDF ডাউনলোড করো।
          </p>
        </div>

        <button
          onClick={handleDirectDownload}
          disabled={downloading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-[15px] font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-[1px] disabled:opacity-70"
        >
          {downloading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              PDF তৈরি হচ্ছে…
            </>
          ) : (
            <>
              <Download className="h-5 w-5" />
              📥 সম্পূর্ণ লেকচার শিট ডাউনলোড করুন
            </>
          )}
        </button>

        {done && !downloading && (
          <p className="text-[12px] text-emerald-600 dark:text-emerald-400">
            ✓ ডাউনলোড সম্পূর্ণ হয়েছে। ফাইলটি Downloads ফোল্ডারে খুঁজে পাবে।
          </p>
        )}
      </section>

      {/* Off-screen hidden render node — fed directly to html2pdf */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          width: "794px", // ~A4 width at 96dpi
          background: "#ffffff",
          color: "#111827",
          padding: "0",
          pointerEvents: "none",
        }}
      >
        <style>{`
          .pdf-root { font-family: 'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif; font-size: 13px; line-height: 1.5; color: #111827; background:#fff; padding: 8px 14px; }
          .pdf-root .pdf-h1 { font-size: 22px; color:#0b1f4d; border-bottom:2px solid #0b1f4d; padding-bottom:6px; margin:8px 0 10px; }
          .pdf-root .pdf-h2 { font-size: 16px; color:#0b1f4d; background:#eef2ff; border-left:4px solid #0b1f4d; padding:5px 8px; margin:14px 0 8px; page-break-after: avoid; }
          .pdf-root .pdf-h3 { font-size: 14px; color:#1e3a8a; margin:8px 0 4px; page-break-after: avoid; }
          .pdf-root .pdf-p { margin: 3px 0; font-size: 12.5px; }
          .pdf-root .pdf-strong { color:#b91c1c; }
          .pdf-root .pdf-em { color:#047857; font-style: normal; font-weight: 600; }
          .pdf-root .pdf-ul, .pdf-root .pdf-ol { margin: 4px 0 6px 20px; padding:0; }
          .pdf-root .pdf-li { margin: 2px 0; font-size: 12.5px; }
          .pdf-root .pdf-table { width:100%; border-collapse: collapse; font-size: 11.5px; margin: 6px 0; }
          .pdf-root .pdf-table th, .pdf-root .pdf-table td { border: 1px solid #94a3b8; padding: 4px 6px; vertical-align: top; }
          .pdf-root .pdf-table th { background:#e0e7ff; color:#0b1f4d; }
          .pdf-root .pdf-hr { border:0; border-top:1px dashed #94a3b8; margin:8px 0; }
          .pdf-root .pdf-quote { background:#fff7ed; border-left:3px solid #f59e0b; padding:6px 8px; margin:6px 0; }
          .pdf-root .pdf-code-inline { font-family: monospace; background:#f1f5f9; padding: 0 3px; border-radius: 2px; font-size: 11.5px; }
          .pdf-root .lecture-gold-stars { color:#f59e0b; display:inline-flex; gap:1px; }
          .pdf-root .lecture-star-icon { width:12px; height:12px; }
          .pdf-root .pdf-h2, .pdf-root .pdf-h3, .pdf-root .pdf-table { page-break-inside: avoid; }
        `}</style>
        <div ref={hiddenRef} className="pdf-root">
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={markdownComponents}
          >
            {processed}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
};

export default LectureSheetViewer;
