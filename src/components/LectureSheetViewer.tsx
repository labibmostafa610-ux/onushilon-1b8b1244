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

  // Generator emits <!-- PAGE --> per concept; treat them as page breaks.
  cleaned = cleaned.replace(/<!--\s*PAGE\s*-->/gi, "<!--PAGEBREAK-->");

  // Normalize MCQ option/question line breaks (both Roman and Bangla option markers)
  cleaned = cleaned.replace(/([^\n])\s+(?=-\s*\((?:[ivxIVX]+|[কখগঘ])\))/g, "$1\n");
  cleaned = cleaned.replace(/([^\n])\s+(?=\*\*\d+\.\*\*)/g, "$1\n\n");

  const mcqIdx = cleaned.search(/^##\s*বহুনির্বাচনী/m);
  if (mcqIdx >= 0) {
    const before = cleaned.slice(0, mcqIdx);
    let mcqPart = cleaned.slice(mcqIdx);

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

    cleaned = before.trimEnd() + "\n\n<!--PAGEBREAK-->\n\n" + mcqPart.trimEnd() + answerKey;
  }

  cleaned = cleaned.replace(
    /(^|\n)(##\s*সৃজনশীল[^\n]*)/m,
    "$1<!--PAGEBREAK-->\n\n$2",
  );

  // Collapse runs of multiple consecutive PAGEBREAKs (caused by empty chunks)
  cleaned = cleaned.replace(/(?:\s*<!--PAGEBREAK-->\s*){2,}/g, "\n\n<!--PAGEBREAK-->\n\n");

  return cleaned;
}

// Pull fenced ```mermaid / ```svg blocks out before markdown parsing so they
// render as diagrams instead of plain code blocks.
function extractDiagrams(src: string): { text: string; tokens: string[] } {
  const tokens: string[] = [];
  const re = /```(mermaid|svg)\n([\s\S]*?)```/g;
  const text = src.replace(re, (_m, kind: string, body: string) => {
    const trimmed = body.trim();
    let html = "";
    if (kind === "mermaid") {
      html = `<pre class="mermaid">${trimmed
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")}</pre>`;
    } else {
      // raw SVG passthrough — add class for sizing
      html = trimmed.replace(/<svg\b/i, '<svg class="diagram"');
    }
    tokens.push(`<div class="diagram-wrap">${html}</div>`);
    return `@@DIAG${tokens.length - 1}@@`;
  });
  return { text, tokens };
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
  // 1. Pull diagrams first (mermaid/svg) so marked won't escape them.
  const { text: noDiag, tokens: diagTokens } = extractDiagrams(md);
  // 2. Pull math expressions.
  const { text, tokens } = extractMath(noDiag);
  // 3. Split on pagebreak markers, parse each page, drop empty pages.
  const parts = text.split(/<!--PAGEBREAK-->/g);
  const htmlParts = parts
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => {
      let html = marked.parse(part, { async: false, gfm: true, breaks: false }) as string;
      html = html.replace(/@@MATH(\d+)@@/g, (_m, i) => tokens[Number(i)] ?? "");
      html = html.replace(/@@DIAG(\d+)@@/g, (_m, i) => diagTokens[Number(i)] ?? "");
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
<html lang="bn" style="color-scheme: dark;">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark only">
<meta name="supported-color-schemes" content="dark">
<meta name="theme-color" content="#000000">
<title>${safeTitle} — Premium Lecture Sheet</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Playfair+Display:wght@700;800;900&family=Inter:wght@400;500;600;700&display=swap">
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  :root { color-scheme: dark only; }
  html, body {
    margin: 0; padding: 0;
    background-color: #000000 !important;
    color: #FFFFFF !important;
    color-scheme: dark only;
    forced-color-adjust: none;
  }
  body {
    font-family: 'Hind Siliguri', 'Noto Sans Bengali', 'Inter', 'Segoe UI', Tahoma, Arial, sans-serif;
    line-height: 1.8;
    font-size: 17px;
    padding: 40px 16px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet { max-width: 920px; margin: 0 auto; background: transparent; }

  .cover {
    text-align: center;
    padding: 80px 28px 60px;
    border: 1px solid rgba(34, 211, 238, 0.25);
    border-radius: 20px;
    background:
      radial-gradient(ellipse at top, rgba(127,29,29,0.35), transparent 60%),
      #000000;
    margin-bottom: 56px;
    box-shadow: 0 30px 80px -30px rgba(34, 211, 238, 0.25), 0 0 0 1px rgba(255,255,255,0.04);
    position: relative;
    overflow: hidden;
  }
  .cover::before {
    content: "";
    position: absolute;
    inset: 0;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 300'><text x='50%25' y='58%25' text-anchor='middle' font-family='Playfair Display, serif' font-size='120' font-weight='900' fill='rgba(255,255,255,0.05)'>Onushilon</text></svg>");
    background-repeat: no-repeat;
    background-position: center;
    background-size: 85% auto;
    pointer-events: none;
  }
  .cover .brand {
    font-family: 'Playfair Display', serif;
    color: #22D3EE;
    font-size: 13px;
    letter-spacing: 5px;
    text-transform: uppercase;
    margin-bottom: 20px;
    position: relative;
  }
  .cover h1 {
    font-family: 'Playfair Display', serif;
    background: linear-gradient(135deg, #C4B5FD 0%, #22D3EE 50%, #34D399 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    color: transparent;
    font-size: 42px;
    margin: 0 0 16px;
    border: none;
    padding: 0;
    position: relative;
  }
  .cover .sub { color: #CBD5E1; font-size: 14px; position: relative; }

  .page {
    background: #000000 !important;
    color: #FFFFFF !important;
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 16px;
    padding: 56px 44px;
    margin-bottom: 48px;
    box-shadow:
      0 25px 60px -30px rgba(127, 29, 29, 0.45),
      0 0 0 1px rgba(34, 211, 238, 0.06),
      inset 0 1px 0 rgba(255,255,255,0.04);
    page-break-after: always;
    break-after: page;
    position: relative;
    overflow: hidden;
  }
  .page::before {
    content: "";
    position: absolute;
    inset: 0;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 300'><text x='50%25' y='58%25' text-anchor='middle' font-family='Playfair Display, serif' font-size='140' font-weight='900' fill='rgba(255,255,255,0.035)' transform='rotate(-22 300 150)'>Onushilon</text></svg>");
    background-repeat: no-repeat;
    background-position: center;
    background-size: 95% auto;
    pointer-events: none;
    z-index: 0;
  }
  .page > * { position: relative; z-index: 1; }
  .page:last-child { page-break-after: auto; break-after: auto; }

  h1 {
    font-family: 'Playfair Display', 'Hind Siliguri', serif;
    background: linear-gradient(135deg, #C4B5FD 0%, #22D3EE 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    color: transparent;
    border-bottom: 2px solid rgba(34, 211, 238, 0.4);
    padding-bottom: 12px;
    font-size: 30px;
    margin-top: 0;
    margin-bottom: 22px;
  }
  h2 {
    font-family: 'Playfair Display', 'Hind Siliguri', serif;
    color: #22D3EE;
    margin-top: 36px;
    margin-bottom: 14px;
    font-size: 24px;
    padding: 10px 14px;
    background: linear-gradient(90deg, rgba(127,29,29,0.55) 0%, rgba(0,0,0,0.0) 100%);
    border-left: 4px solid #DC2626;
    border-radius: 0 8px 8px 0;
  }
  h3 {
    font-family: 'Playfair Display', 'Hind Siliguri', serif;
    color: #34D399;
    font-size: 19px;
    margin-top: 26px;
    margin-bottom: 10px;
    letter-spacing: 0.2px;
  }
  h4 { color: #C4B5FD; font-size: 17px; margin-top: 20px; }
  p {
    margin: 12px 0;
    color: #FFFFFF;
    font-family: 'Hind Siliguri', 'Inter', sans-serif;
    font-size: 17px;
    line-height: 1.85;
  }
  strong {
    background: linear-gradient(135deg, #FCA5A5 0%, #FFFFFF 60%, #C4B5FD 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    color: transparent;
    font-weight: 700;
  }
  em { color: #34D399; font-style: italic; }
  ul, ol { padding-left: 26px; color: #FFFFFF; font-family: 'Hind Siliguri', sans-serif; font-size: 17px; }
  li { margin: 6px 0; color: #FFFFFF; }
  li::marker { color: #22D3EE; }
  blockquote {
    border-left: 4px solid #DC2626;
    background: linear-gradient(90deg, rgba(127,29,29,0.55) 0%, rgba(0,0,0,0.0) 100%);
    margin: 20px 0;
    padding: 14px 20px;
    color: #FECACA;
    border-radius: 0 10px 10px 0;
    font-family: 'Hind Siliguri', sans-serif;
    font-size: 17px;
    font-weight: 500;
  }
  blockquote p { color: #FECACA; margin: 4px 0; }
  code {
    background: rgba(34, 211, 238, 0.1);
    color: #22D3EE;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.92em;
    font-family: 'Fira Code', monospace;
  }
  pre {
    background: rgba(255,255,255,0.04);
    color: #FFFFFF;
    padding: 14px;
    border-radius: 8px;
    overflow-x: auto;
    border: 1px solid rgba(255,255,255,0.08);
  }
  .diagram-wrap {
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(34, 211, 238, 0.2);
    border-radius: 12px;
    padding: 16px;
    margin: 20px 0;
    text-align: center;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .diagram-wrap pre.mermaid { background: transparent; border: none; padding: 0; text-align: center; color: #FFFFFF; }
  svg.diagram { display: block; margin: 0 auto; max-width: 100%; height: auto; }
  svg.diagram text { fill: #FFFFFF; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 22px 0;
    background: rgba(255,255,255,0.02);
    border-radius: 10px;
    overflow: hidden;
    page-break-inside: avoid;
    break-inside: avoid;
    font-family: 'Hind Siliguri', sans-serif;
    font-size: 15px;
  }
  th, td {
    border: 1px solid rgba(255,255,255,0.1);
    padding: 11px 13px;
    text-align: left;
    color: #FFFFFF;
    vertical-align: top;
  }
  th { background: linear-gradient(135deg, #7F1D1D 0%, #000000 100%); color: #FFFFFF !important; font-weight: 600; letter-spacing: 0.3px; }
  tr:nth-child(even) td { background: rgba(255,255,255,0.03); }
  hr { border: none; border-top: 1px dashed rgba(255,255,255,0.15); margin: 28px 0; }
  a { color: #22D3EE; }
  .katex { color: #FFFFFF; font-size: 1.05em; }
  .katex-display {
    margin: 20px 0;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 12px 16px;
    background: linear-gradient(90deg, rgba(127,29,29,0.35), rgba(0,0,0,0));
    border-left: 3px solid #DC2626;
    border-radius: 0 8px 8px 0;
  }
  @media print {
    body { background: #000000; padding: 0; }
    .page { border-radius: 0; margin: 0 0 12mm 0; padding: 18mm; box-shadow: none; }
    .cover { box-shadow: none; }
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
  <script type="module">
    import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.esm.min.mjs";
    mermaid.initialize({
      startOnLoad: true,
      theme: "dark",
      securityLevel: "loose",
      fontFamily: "Hind Siliguri, sans-serif",
      themeVariables: {
        background: "#000000",
        primaryColor: "#0F172A",
        primaryTextColor: "#FFFFFF",
        primaryBorderColor: "#22D3EE",
        lineColor: "#22D3EE",
        textColor: "#FFFFFF"
      }
    });
  </script>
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
