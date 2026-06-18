import React, { useMemo } from "react";
import { ArrowLeft, Download, CheckCircle2 } from "lucide-react";
import { marked } from "marked";
import katex from "katex";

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
    .trim();

  // Normalize MCQ option/question line breaks (both Roman and Bangla option markers)
  cleaned = cleaned.replace(/([^\n])\s+(?=-\s*\((?:[ivxIVX]+|[কখগঘ])\))/g, "$1\n");
  cleaned = cleaned.replace(/([^\n])\s+(?=\*\*\d+\.\*\*)/g, "$1\n\n");

  const mcqIdx = cleaned.search(/^##\s*বহুনির্বাচনী/m);
  if (mcqIdx >= 0) {
    const before = cleaned.slice(0, mcqIdx);
    let mcqPart = cleaned.slice(mcqIdx);

    // Force each question marker onto its own line, with a blank line before it.
    mcqPart = mcqPart.replace(/([^\n])\s*(\*\*\d+\.\*\*)/g, "$1\n\n$2");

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
        "\n\n<!--PAGEBREAK-->\n\n## উত্তরমালা (Answer Key)\n\n" +
        [header, sep, ...rows].join("\n") +
        "\n";
    }

    // Insert page break before MCQ section
    cleaned = before.trimEnd() + "\n\n<!--PAGEBREAK-->\n\n" + mcqPart.trimEnd() + answerKey;
  }

  // Insert page break before CQ section
  cleaned = cleaned.replace(
    /(^|\n)(##\s*সৃজনশীল[^\n]*)/m,
    "$1<!--PAGEBREAK-->\n\n$2",
  );

  return cleaned;
}

function safeFilename(name: string) {
  return `${name.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, "_").slice(0, 80)}_Premium_Sheet.html`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Render KaTeX expressions inside an HTML string. We extract math BEFORE markdown
// parsing using placeholders so $ and \ don't get mangled, then re-inject.
function extractMath(src: string): { text: string; tokens: string[] } {
  const tokens: string[] = [];
  const re = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g;
  const text = src.replace(re, (_m, b1, b2, i1, i2) => {
    const display = b1 ?? b2;
    const inline = i1 ?? i2;
    const expr = (display ?? inline ?? "").trim();
    let html = "";
    try {
      html = katex.renderToString(expr, {
        displayMode: display !== undefined,
        throwOnError: false,
        strict: "ignore",
        output: "html",
      });
    } catch {
      html = escapeHtml(expr);
    }
    tokens.push(html);
    return `@@MATH${tokens.length - 1}@@`;
  });
  return { text, tokens };
}

function renderMarkdownWithMath(md: string): string {
  const { text, tokens } = extractMath(md);
  // Split on pagebreak markers to preserve them through marked
  const parts = text.split(/<!--PAGEBREAK-->/g);
  const htmlParts = parts.map((part) => {
    let html = marked.parse(part, { async: false, gfm: true, breaks: false }) as string;
    html = html.replace(/@@MATH(\d+)@@/g, (_m, i) => tokens[Number(i)] ?? "");
    return `<section class="page">${html}</section>`;
  });
  return htmlParts.join("\n");
}

export const LectureSheetViewer: React.FC<LectureSheetViewerProps> = ({
  title,
  content,
  onBack,
}) => {
  const processed = useMemo(() => preprocessContent(content), [content]);

  const handlePremiumSheetDownload = () => {
    try {
      const bodyHtml = renderMarkdownWithMath(processed);
      const safeTitle = escapeHtml(title || "Lecture Sheet");

      const styledTemplate = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle} — Premium Lecture Sheet</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous">
<style>
  @page { size: A4; margin: 18mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    background-color: #0B0F19;
    color: #F3F4F6;
    font-family: 'Hind Siliguri', 'Noto Sans Bengali', 'Segoe UI', Tahoma, Arial, sans-serif;
    line-height: 1.75;
    font-size: 15px;
    padding: 24px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet { max-width: 900px; margin: 0 auto; }
  .cover {
    text-align: center;
    padding: 60px 20px 40px;
    border: 1px solid #1F2937;
    border-radius: 16px;
    background: linear-gradient(160deg, #111827 0%, #0B0F19 100%);
    margin-bottom: 28px;
  }
  .cover .brand {
    color: #10B981;
    font-size: 13px;
    letter-spacing: 4px;
    text-transform: uppercase;
    margin-bottom: 18px;
  }
  .cover h1 {
    color: #10B981;
    font-size: 32px;
    margin: 0 0 14px;
    border: none;
    padding: 0;
  }
  .cover .sub { color: #9CA3AF; font-size: 14px; }
  .page {
    background: #0F172A;
    border: 1px solid #1F2937;
    border-radius: 14px;
    padding: 32px;
    margin-bottom: 24px;
    page-break-after: always;
    break-after: page;
  }
  .page:last-child { page-break-after: auto; break-after: auto; }
  h1 {
    color: #10B981;
    border-bottom: 2px solid #10B981;
    padding-bottom: 10px;
    font-size: 26px;
    margin-top: 0;
  }
  h2 {
    color: #34D399;
    margin-top: 28px;
    font-size: 20px;
    border-left: 4px solid #10B981;
    padding-left: 12px;
  }
  h3 { color: #6EE7B7; font-size: 17px; margin-top: 22px; }
  p { margin: 10px 0; color: #E5E7EB; }
  strong { color: #FBBF24; }
  em { color: #A7F3D0; }
  ul, ol { padding-left: 24px; color: #E5E7EB; }
  li { margin: 6px 0; }
  blockquote {
    border-left: 4px solid #10B981;
    background: #111827;
    margin: 16px 0;
    padding: 12px 18px;
    color: #D1D5DB;
    border-radius: 0 8px 8px 0;
  }
  code {
    background: #111827;
    color: #FCD34D;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.92em;
  }
  pre {
    background: #111827;
    color: #E5E7EB;
    padding: 14px;
    border-radius: 8px;
    overflow-x: auto;
    border: 1px solid #1F2937;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 20px 0;
    background: #111827;
    border-radius: 8px;
    overflow: hidden;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  th, td {
    border: 1px solid #374151;
    padding: 10px 12px;
    text-align: left;
    color: #E5E7EB;
    vertical-align: top;
  }
  th { background-color: #10B981; color: #ffffff; font-weight: 600; }
  tr:nth-child(even) td { background: #0F172A; }
  hr { border: none; border-top: 1px dashed #374151; margin: 24px 0; }
  a { color: #34D399; }
  .katex { color: #F3F4F6; font-size: 1.05em; }
  .katex-display { margin: 16px 0; overflow-x: auto; overflow-y: hidden; }
  @media print {
    body { background: #0B0F19; padding: 0; }
    .page { border: none; border-radius: 0; margin: 0; padding: 0; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <header class="cover">
      <div class="brand">Onushilon · Lecture Sheet</div>
      <h1>${safeTitle}</h1>
      <div class="sub">সম্পূর্ণ গাইড — কনসেপ্ট · সৃজনশীল · বহুনির্বাচনী</div>
    </header>
    ${bodyHtml}
  </div>
</body>
</html>`;

      const fileBlob = new Blob([styledTemplate], { type: "text/html;charset=utf-8" });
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
            {title} — প্রিমিয়াম ডার্ক টেমপ্লেটে সাজানো সম্পূর্ণ গাইড। নিচের বাটনে ট্যাপ করে ডাউনলোড করো।
          </p>
        </div>

        <button
          onClick={handlePremiumSheetDownload}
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
