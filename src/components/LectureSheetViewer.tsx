import React, { useMemo, useState } from "react";
import { ArrowLeft, Download, CheckCircle2 } from "lucide-react";
import { marked } from "marked";

interface LectureSheetViewerProps {
  title: string;
  content: string;
  onBack: () => void;
}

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
        rows.push(
          "| " + slice.map((a) => (a.num ? `**${a.num}.** ${a.ans}` : " ")).join(" | ") + " |",
        );
      }
      answerKey =
        "\n\n## উত্তরমালা (Answer Key)\n\n" + [header, sep, ...rows].join("\n") + "\n";
    }

    cleaned = before + mcqPart.trimEnd() + answerKey;
  }

  return cleaned;
}

function safeFilename(name: string) {
  return `${name.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, "_").slice(0, 80)}_Lecture_Sheet.html`;
}

export const LectureSheetViewer: React.FC<LectureSheetViewerProps> = ({
  title,
  content,
  onBack,
}) => {
  const processed = useMemo(() => preprocessContent(content), [content]);
  const [done, setDone] = useState(false);

  const handleDirectStorageDownload = () => {
    try {
      const htmlBody = marked.parse(processed, { async: false }) as string;
      const targetContent = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: 'Hind Siliguri', Arial, sans-serif; padding: 20px; color: #000; background: #fff; line-height: 1.5; }
  .container { max-width: 800px; margin: 0 auto; }
  @media print { .container { columns: 2; column-gap: 28px; } .answer-key-grid { columns: 1; } }
  h1 { color: #0b1f4d; border-bottom: 2px solid #0b1f4d; padding-bottom: 6px; }
  h2 { color: #047857; background: #ecfdf5; border-left: 4px solid #047857; padding: 6px 10px; break-inside: avoid; page-break-inside: avoid; }
  h3 { color: #1e3a8a; break-inside: avoid; page-break-inside: avoid; }
  p, li { break-inside: avoid; page-break-inside: avoid; }
  strong { color: #b91c1c; }
  em { color: #047857; font-style: normal; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 13px; }
  th, td { border: 1px solid #94a3b8; padding: 4px 6px; vertical-align: top; }
  th { background: #dbeafe; color: #0b1f4d; }
  blockquote { background: #fff7ed; border-left: 3px solid #f59e0b; padding: 6px 10px; margin: 6px 0; }
  hr { border: 0; border-top: 1px dashed #94a3b8; margin: 8px 0; }
</style>
</head>
<body>
  <div class="container">
    <h1>${title}</h1>
    ${htmlBody}
  </div>
</body>
</html>`;

      const blob = new Blob([targetContent], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = safeFilename(title);
      link.setAttribute("aria-label", "download");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDone(true);
    } catch (error) {
      console.error("Download failed", error);
    }
  };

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
            {title} — সম্পূর্ণ গাইড তৈরি হয়েছে। নিচের বাটনে ট্যাপ করে ফাইল ডাউনলোড করো।
          </p>
        </div>

        <button
          onClick={handleDirectStorageDownload}
          aria-label="download"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-[15px] font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-[1px]"
        >
          <Download className="h-5 w-5" />
          📥 সরাসরি লেকচার শিট ডাউনলোড করুন
        </button>

        {done && (
          <p className="text-[12px] text-emerald-600 dark:text-emerald-400">
            ✓ ডাউনলোড শুরু হয়েছে। ফাইলটি Downloads ফোল্ডারে খুঁজে পাবে।
          </p>
        )}
      </section>
    </div>
  );
};

export default LectureSheetViewer;
