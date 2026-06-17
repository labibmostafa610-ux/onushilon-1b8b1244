import React, { useMemo, useState, useRef } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft, Download, Star } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import html2pdf from "html2pdf.js";
import "katex/dist/katex.min.css";

interface LectureSheetViewerProps {
  title: string;
  content: string; // Dynamic Markdown content from Gemini API
  onBack: () => void;
}

const PAGE_SPLIT_PATTERN = /\n\s*(?:---+|<!--\s*PAGE\s*-->)\s*\n/gi;

function splitPages(markdown: string) {
  const cleaned = markdown
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/<!--\s*COMPLETE_LECTURE_SHEET\s*-->/gi, "")
    .trim();

  const pages = cleaned
    .split(PAGE_SPLIT_PATTERN)
    .map((page) => page.trim())
    .filter(Boolean);

  return pages.length ? pages : cleaned ? [cleaned] : [];
}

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

export const LectureSheetViewer: React.FC<LectureSheetViewerProps> = ({
  title,
  content,
  onBack,
}) => {
  const pages = useMemo(() => splitPages(content), [content]);
  const [currentPage, setCurrentPage] = useState(0);
  const activePage = pages[Math.min(currentPage, Math.max(0, pages.length - 1))] ?? "";
  const sheetTemplateRef = useRef<HTMLDivElement>(null);

  const handleDownloadPDF = () => {
    const element = sheetTemplateRef.current;
    if (!element) return;

    const opt = {
      margin: [15, 15, 20, 15] as [number, number, number, number],
      filename: `${title.replace(/\s+/g, '_')}_Lecture_Sheet.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#131B2E' },
      jsPDF: { unit: 'mm' as const, format: 'a4' as const, orientation: 'portrait' as const }
    };

    html2pdf().from(element).set(opt).save();
  };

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

  return (
    <div className="lecture-viewer-shell">
      <div className="lecture-viewer-screen">
      <div className="lecture-viewer-toolbar">
        <button
          onClick={onBack}
          className="lecture-toolbar-button lecture-back-button"
        >
          <ArrowLeft className="lecture-toolbar-icon" />
          <span className="font-medium">ফিরে যান</span>
        </button>
        <h1 className="lecture-viewer-title">
          {title}
        </h1>
        <button
          onClick={handleDownloadPDF}
          className="lecture-toolbar-button lecture-download-button"
        >
          <Download className="lecture-toolbar-icon" />
          <span className="hidden sm:inline">PDF ডাউনলোড</span>
        </button>
      </div>

      <div className="lecture-book-page">
        <div className="lecture-book-ribbon" />

        <div className="lecture-book-prose">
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
              onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
              className="lecture-page-button"
            >
              <ChevronLeft className="lecture-page-icon" /> Previous
            </button>
            <span className="lecture-page-counter">
              PAGE {currentPage + 1} OF {pages.length}
            </span>
            <button
              disabled={currentPage === pages.length - 1}
              onClick={() =>
                setCurrentPage((prev) => Math.min(pages.length - 1, prev + 1))
              }
              className="lecture-page-button"
            >
              Next <ChevronRight className="lecture-page-icon" />
            </button>
          </div>
        )}
      </div>
      </div>

      {/* Hidden export container for html2pdf — all pages rendered here for PDF capture */}
      <div
        ref={sheetTemplateRef}
        className="lecture-export-pages"
        aria-hidden="true"
      >
        {pages.map((page, index) => (
          <article className="lecture-export-page" key={`export-page-${index}`}>
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={markdownComponents}>
              {page}
            </ReactMarkdown>
          </article>
        ))}
      </div>
    </div>
  );
};

export default LectureSheetViewer;
