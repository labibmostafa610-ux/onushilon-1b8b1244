import React, { useMemo } from "react";
import { ArrowLeft, Download, CheckCircle2 } from "lucide-react";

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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export const LectureSheetViewer: React.FC<LectureSheetViewerProps> = ({
  title,
  content,
  onBack,
}) => {
  const processed = useMemo(() => preprocessContent(content), [content]);

  const handleDirectStorageDownload = () => {
    try {
      const rawHTMLTemplate = `
<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title || "Lecture_Sheet")}</title>
<style>
  body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; color: #000000; background: #ffffff; line-height: 1.6; }
  .book-wrapper { max-width: 900px; margin: 0 auto; columns: 2; column-gap: 40px; }
  h1, h2, h3 { color: #047857; page-break-inside: avoid; break-inside: avoid; }
  .lecture-content { white-space: pre-wrap; font-size: 14px; }
  .cq-block { margin-bottom: 25px; page-break-inside: avoid; break-inside: avoid; border-bottom: 1px dashed #ccc; padding-bottom: 15px; }
  .sub-question { display: block; margin-top: 6px; font-weight: bold; padding-left: 10px; }
  .mcq-container { page-break-inside: avoid; break-inside: avoid; margin-bottom: 15px; }
  .answer-matrix { display: grid; grid-template-columns: repeat(10, 1fr); gap: 10px; margin-top: 50px; page-break-before: always; }
  .matrix-cell { border: 1px solid #000; padding: 5px; text-align: center; font-weight: bold; }
</style>
</head>
<body>
  <div class="book-wrapper">
    <h1 style="text-align: center; columns: 1; margin-bottom: 40px;">${escapeHtml(title || "Lecture Sheet")}</h1>
    <div class="lecture-content">${escapeHtml(processed)}</div>
  </div>
</body>
</html>`;

      const fileBlob = new Blob([rawHTMLTemplate], { type: "text/html;charset=utf-8" });
      const downloadBlobUrl = URL.createObjectURL(fileBlob);
      const triggerLink = document.createElement("a");
      triggerLink.href = downloadBlobUrl;
      triggerLink.download = safeFilename(title || "Lecture_Sheet");
      document.body.appendChild(triggerLink);
      triggerLink.click();
      document.body.removeChild(triggerLink);
      URL.revokeObjectURL(downloadBlobUrl);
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

      </section>
    </div>
  );
};

export default LectureSheetViewer;
