import React, { useMemo, useState, useRef } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft, Download, Star, Loader2 } from "lucide-react";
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

const PAGE_SPLIT_PATTERN = /\n\s*(?:<!--\s*PAGE\s*-->|---+)\s*\n/gi;

/* ----------------------------- preprocessing ----------------------------- */

function preprocessContent(md: string) {
  let cleaned = md
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/<!--\s*COMPLETE_LECTURE_SHEET\s*-->/gi, "")
    .trim();

  // Force each sub-question (ক)/খ)/গ)/ঘ)) onto its own line.
  cleaned = cleaned.replace(/([^\n])\s+(?=[কখগঘ]\))/g, "$1\n");

  // Find MCQ section, strip answers, build Answer Key.
  const mcqIdx = cleaned.search(/^##\s*বহুনির্বাচনী/m);
  if (mcqIdx >= 0) {
    const before = cleaned.slice(0, mcqIdx);
    let mcqPart = cleaned.slice(mcqIdx);

    const answers: { num: string; ans: string }[] = [];
    // Capture "**N.** ... **উত্তর:** (X)" and strip the answer line.
    mcqPart = mcqPart.replace(
      /\*\*(\d+)\.\*\*([\s\S]*?)(?:\n+\s*\*\*উত্তর[:：]\*\*\s*\(?\s*([^)\n]+?)\s*\)?\s*(?=\n|$))/g,
      (_m, n: string, body: string, ans: string) => {
        answers.push({ num: n, ans: ans.trim() });
        return `**${n}.**${body.trimEnd()}`;
      },
    );
    // Fallback: any leftover answer lines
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
          "| " +
            slice
              .map((a) => (a.num ? `**${a.num}.** ${a.ans}` : " "))
              .join(" | ") +
            " |",
        );
      }
      answerKey =
        "\n\n<!-- PAGE -->\n\n## উত্তরমালা (Answer Key)\n\n" +
        [header, sep, ...rows].join("\n") +
        "\n";
    }

    cleaned = before + mcqPart.trimEnd() + answerKey;
  }

  return cleaned;
}

function splitPages(markdown: string) {
  const pages = markdown.split(PAGE_SPLIT_PATTERN).map((p) => p.trim()).filter(Boolean);
  return pages.length ? pages : markdown ? [markdown] : [];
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
    <span className="lecture-gold-stars" aria-label={`${count} star importance`}>
      {Array.from({ length: count }).map((_, index) => (
        <Star key={`${keyPrefix}-${index}`} className="lecture-star-icon" fill="currentColor" />
      ))}
    </span>
  );
}

function decorateText(text: string) {
  return text.split(/(⭐{1,5}|★{1,5})/g).map((part, index) => {
    if (/^(⭐|★)+$/.test(part)) return goldStars(part.length, `star-${index}`);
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

function sanitizeSvg(svg: string) {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+=("[^"]*"|'[^']*')/gi, "")
    .replace(/javascript:/gi, "");
}

const markdownComponents = {
  h1: ({ children }: any) => <h1 className="lecture-title-heading">{decorate(children)}</h1>,
  h2: ({ children }: any) => <h2 className="lecture-section-heading">{decorate(children)}</h2>,
  h3: ({ children }: any) => <h3 className="lecture-sub-heading">{decorate(children)}</h3>,
  p: ({ children }: any) => {
    const text = textFrom(children);
    const isHighlight = /মনে রাখ|শর্টকাট|formula|hack|ফর্মুলা|টিপস|গুরুত্বপূর্ণ|important|নোট|⭐|★/i.test(text);
    return <p className={isHighlight ? "lecture-paragraph lecture-highlight-line" : "lecture-paragraph"}>{decorate(children)}</p>;
  },
  li: ({ children }: any) => <li className="lecture-list-item">{decorate(children)}</li>,
  ul: ({ children }: any) => <ul className="lecture-list lecture-list-unordered">{children}</ul>,
  ol: ({ children }: any) => <ol className="lecture-list lecture-list-ordered">{children}</ol>,
  strong: ({ children }: any) => {
    const text = textFrom(children);
    return <strong className={/উত্তর|answer/i.test(text) ? "lecture-badge lecture-badge-answer" : "lecture-badge"}>{decorate(children)}</strong>;
  },
  em: ({ children }: any) => <em className="lecture-emphasis">{decorate(children)}</em>,
  blockquote: ({ children }: any) => <div className="lecture-note-box">{children}</div>,
  table: ({ children }: any) => <div className="lecture-table-wrap"><table className="lecture-table">{children}</table></div>,
  th: ({ children }: any) => <th>{decorate(children)}</th>,
  td: ({ children }: any) => <td>{decorate(children)}</td>,
  code: ({ inline, className, children }: any) => {
    const raw = String(children ?? "");
    const language = /language-(\w+)/.exec(className ?? "")?.[1];
    if (!inline && language === "svg" && raw.trim().startsWith("<svg")) {
      return <div className="lecture-visual-box" dangerouslySetInnerHTML={{ __html: sanitizeSvg(raw) }} />;
    }
    return <code className={inline ? "lecture-inline-code" : "lecture-code-block"}>{children}</code>;
  },
  hr: () => <hr className="lecture-divider" />,
};

/* --------------------------------- PDF ----------------------------------- */
/* Lightweight print-stream pipeline: clone the rendered markdown HTML into a
   hidden iframe with compact guidebook print CSS and trigger the native
   "Save as PDF" dialog. No html2canvas, no jsPDF — compiles in milliseconds. */

const PRINT_CSS = `
  @page { size: A4; margin: 12mm 10mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: #ffffff !important;
    color: #111827 !important;
    font-family: 'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif;
    font-size: 10.5pt; line-height: 1.45;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .lecture-sheet-container { display: block; padding: 0; }
  h1, h2, h3, h4 { color: #0b1f4d !important; margin: 6pt 0 4pt; break-after: avoid; page-break-after: avoid; }
  h1 { font-size: 18pt; border-bottom: 2pt solid #0b1f4d; padding-bottom: 4pt; }
  h2 { font-size: 13pt; background: #eef2ff; padding: 4pt 6pt; border-left: 3pt solid #0b1f4d; }
  h3 { font-size: 11pt; color: #1e3a8a !important; }
  p, li { font-size: 10pt; margin: 2pt 0; }
  strong { color: #b91c1c !important; }
  em { color: #047857 !important; font-style: normal; font-weight: 600; }
  ul, ol { margin: 3pt 0 4pt 16pt; padding: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; margin: 4pt 0; }
  th, td { border: 0.5pt solid #94a3b8; padding: 3pt 5pt; vertical-align: top; }
  th { background: #e0e7ff; color: #0b1f4d; }
  code { font-family: 'JetBrains Mono', monospace; font-size: 9pt; background: #f1f5f9; padding: 0 3pt; border-radius: 2pt; }
  hr { border: 0; border-top: 0.5pt dashed #94a3b8; margin: 6pt 0; }
  blockquote { background: #fff7ed; border-left: 3pt solid #f59e0b; padding: 4pt 6pt; margin: 4pt 0; }

  /* CQ sub-questions ALWAYS stack vertically */
  .lecture-pdf-page p { white-space: pre-wrap; }
  .cq-sub-question { display: block !important; margin-left: 0 !important; margin-top: 4pt !important; }

  /* Two-column dense layout for CQ pages */
  .lecture-pdf-columns {
    column-count: 2; column-gap: 6mm;
  }
  .lecture-pdf-columns > * { break-inside: avoid; page-break-inside: avoid; }
  .lecture-pdf-columns h2 { column-span: all; }

  /* Section page-breaks */
  section.lecture-pdf-page { page-break-before: auto; break-inside: auto; padding: 0 0 4mm; }
  section.lecture-pdf-page + section.lecture-pdf-page { page-break-before: always; }

  /* Keep headings + question blocks intact */
  h1, h2, h3 { break-inside: avoid !important; page-break-inside: avoid !important; }
  table, blockquote { break-inside: avoid; page-break-inside: avoid; }

  .nav-controls-class, .html2pdf__page-break-skip { display: none !important; }
`;

async function exportPdf(rootEl: HTMLElement, title: string) {
  // Mark sub-question paragraphs so print CSS can stack them.
  const clone = rootEl.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("p").forEach((p) => {
    if (/^[কখগঘ]\)/.test((p.textContent ?? "").trim())) {
      p.classList.add("cq-sub-question");
    }
  });

  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8">
<title>${title.replace(/[<>&]/g, "")}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css">
<style>${PRINT_CSS}</style>
</head><body><div class="lecture-sheet-container">${clone.innerHTML}</div>
<script>
  (function(){
    function go(){ try { window.focus(); window.print(); } catch(e){} }
    if (document.readyState === 'complete') setTimeout(go, 250);
    else window.addEventListener('load', function(){ setTimeout(go, 250); });
    // 30s hard safety: if print never fires, close anyway.
    setTimeout(function(){ try { window.close(); } catch(e){} }, 30000);
  })();
<\/script></body></html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  await new Promise<void>((resolve) => {
    const idoc = iframe.contentDocument!;
    idoc.open();
    idoc.write(html);
    idoc.close();
    const cleanup = () => { setTimeout(() => iframe.remove(), 1000); };
    iframe.contentWindow?.addEventListener("afterprint", cleanup, { once: true });
    // resolve quickly so spinner clears
    setTimeout(resolve, 600);
    // hard 30s budget
    setTimeout(cleanup, 30000);
  });
}


/* -------------------------------- viewer --------------------------------- */

export const LectureSheetViewer: React.FC<LectureSheetViewerProps> = ({ title, content, onBack }) => {
  const processed = useMemo(() => preprocessContent(content), [content]);
  const pages = useMemo(() => splitPages(processed), [processed]);
  const [currentPage, setCurrentPage] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const activePage = pages[Math.min(currentPage, Math.max(0, pages.length - 1))] ?? "";
  const exportRef = useRef<HTMLDivElement>(null);

  async function handleDownloadPDF() {
    if (!exportRef.current || downloading) return;
    setDownloading(true);
    try {
      await exportPdf(exportRef.current, `${title.replace(/\s+/g, "_")}_Lecture_Sheet.pdf`);
    } catch (err) {
      console.error("PDF export failed", err);
      alert("PDF তৈরি করা যায়নি। দয়া করে আবার চেষ্টা করুন।\n\n" + (err instanceof Error ? err.message : ""));
    } finally {
      setDownloading(false);
    }
  }

  const isCqPage = /##\s*সৃজনশীল/.test(activePage);

  return (
    <div className="lecture-viewer-shell">
      <div className="lecture-viewer-screen">
        <div className="lecture-viewer-toolbar">
          <button onClick={onBack} className="lecture-toolbar-button lecture-back-button">
            <ArrowLeft className="lecture-toolbar-icon" />
            <span className="font-medium">ফিরে যান</span>
          </button>
          <h1 className="lecture-viewer-title">{title}</h1>
          <button onClick={handleDownloadPDF} disabled={downloading} className="lecture-toolbar-button lecture-download-button">
            {downloading ? <Loader2 className="lecture-toolbar-icon animate-spin" /> : <Download className="lecture-toolbar-icon" />}
            <span className="hidden sm:inline">{downloading ? "তৈরি হচ্ছে…" : "PDF ডাউনলোড"}</span>
          </button>
        </div>

        <div className="lecture-book-page">
          <div className="lecture-book-ribbon" />
          <div className={isCqPage ? "lecture-book-prose lecture-cq-columns" : "lecture-book-prose"}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
              components={markdownComponents}
            >
              {activePage}
            </ReactMarkdown>
          </div>

          {pages.length > 1 && (
            <div className="lecture-pagination">
              <button
                disabled={currentPage === 0}
                onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                className="lecture-page-button"
              >
                <ChevronLeft className="lecture-page-icon" /> Previous
              </button>
              <span className="lecture-page-counter">PAGE {currentPage + 1} OF {pages.length}</span>
              <button
                disabled={currentPage === pages.length - 1}
                onClick={() => setCurrentPage((p) => Math.min(pages.length - 1, p + 1))}
                className="lecture-page-button"
              >
                Next <ChevronRight className="lecture-page-icon" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Hidden export root — section-based capture for jsPDF */}
      <div ref={exportRef} className="lecture-export-root" aria-hidden="true">
        {pages.map((page, idx) => (
          <section key={`pdf-${idx}`} data-pdf-section className={/##\s*সৃজনশীল/.test(page) ? "lecture-pdf-page lecture-pdf-columns" : "lecture-pdf-page"}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
              components={markdownComponents}
            >
              {page}
            </ReactMarkdown>
          </section>
        ))}
      </div>
    </div>
  );
};

export default LectureSheetViewer;
