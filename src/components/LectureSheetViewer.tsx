import React, { useMemo, useState, useRef } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft, Download, Star, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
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

function classForPage(text: string): string {
  // Use double-column layout for the dense CQ section.
  if (/##\s*সৃজনশীল/.test(text)) return "lecture-pdf-page lecture-pdf-columns";
  return "lecture-pdf-page";
}

async function exportPdf(rootEl: HTMLElement, filename: string) {
  const A4_W = 210;
  const A4_H = 297;
  const MARGIN = 10;
  const CONTENT_W = A4_W - MARGIN * 2;
  const GAP = 3;

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let cursorY = MARGIN;

  const sections = Array.from(rootEl.querySelectorAll<HTMLElement>("[data-pdf-section]"));
  for (const section of sections) {
    const canvas = await html2canvas(section, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#131B2E",
      logging: false,
    });
    const imgH = (canvas.height * CONTENT_W) / canvas.width;
    let remaining = A4_H - MARGIN - cursorY;

    // If section taller than a full page, paginate by slicing the canvas vertically.
    if (imgH > A4_H - MARGIN * 2) {
      const pagePxH = ((A4_H - MARGIN * 2) * canvas.width) / CONTENT_W;
      let sy = 0;
      while (sy < canvas.height) {
        if (cursorY > MARGIN) {
          pdf.addPage();
          cursorY = MARGIN;
        }
        const sliceH = Math.min(pagePxH, canvas.height - sy);
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = sliceH;
        const ctx = slice.getContext("2d")!;
        ctx.fillStyle = "#131B2E";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(canvas, 0, sy, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
        const sliceMm = (sliceH * CONTENT_W) / canvas.width;
        pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN, cursorY, CONTENT_W, sliceMm);
        cursorY += sliceMm + GAP;
        sy += sliceH;
        if (sy < canvas.height) {
          pdf.addPage();
          cursorY = MARGIN;
        }
      }
      continue;
    }

    if (imgH > remaining && cursorY > MARGIN) {
      pdf.addPage();
      cursorY = MARGIN;
      remaining = A4_H - MARGIN * 2;
    }
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN, cursorY, CONTENT_W, imgH);
    cursorY += imgH + GAP;
  }

  pdf.save(filename);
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
          <section key={`pdf-${idx}`} data-pdf-section className={classForPage(page)}>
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
