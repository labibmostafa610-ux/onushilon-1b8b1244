import React, { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft, Download } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface LectureSheetViewerProps {
  title: string;
  content: string; // Dynamic Markdown content from Gemini API
  onBack: () => void;
}

export const LectureSheetViewer: React.FC<LectureSheetViewerProps> = ({
  title,
  content,
  onBack,
}) => {
  // Parsing the content into distinct simulated sections/pages based on --- delimiters
  const pages = content
    .split(/---/)
    .map((p) => p.trim())
    .filter(Boolean);
  const [currentPage, setCurrentPage] = useState(0);

  const downloadPDF = () => {
    const win = window.open("", "_blank", "width=900,height=1000");
    if (!win) return;
    const katexHref =
      "https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css";
    const fullHtml = pages
      .map(
        (p, i) => `<div class="sheet-page" key="${i}">${p}</div>`,
      )
      .join("\n<hr class=\"page-break\">\n");
    win.document.write(`<!doctype html><html><head><meta charset="utf-8">
<title>${title} — লেকচার শিট</title>
<link rel="stylesheet" href="${katexHref}">
<style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family:'SolaimanLipi','Hind Siliguri',system-ui,sans-serif; color:#111; line-height:1.7; font-size:12pt; }
  .sheet-page { page-break-after: always; padding-bottom: 8mm; }
  .sheet-page:last-child { page-break-after: auto; }
  h1 { font-size:22pt; border-bottom:2px solid #111; padding-bottom:8px; margin:0 0 14px; }
  h2 { font-size:16pt; margin-top:20px; color:#0f172a; border-left:4px solid #10b981; padding-left:10px; }
  h3 { font-size:13pt; margin-top:14px; color:#1e293b; }
  table { border-collapse:collapse; width:100%; margin:10px 0; }
  th,td { border:1px solid #cbd5e1; padding:6px 10px; text-align:left; }
  th { background:#f1f5f9; }
  code { background:#f1f5f9; padding:2px 5px; border-radius:4px; font-size:11pt; }
  blockquote { border-left:3px solid #94a3b8; padding-left:12px; color:#475569; }
  .page-break { page-break-after: always; border: none; margin: 0; }
</style></head><body>${fullHtml}
<script>window.onload=()=>setTimeout(()=>window.print(),500);</script>
</body></html>`);
    win.document.close();
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white p-4 pb-24 flex flex-col items-center">
      <div className="w-full max-w-4xl flex items-center justify-between border-b border-gray-800 pb-4 mb-6 sticky top-0 bg-[#0B0F19]/90 backdrop-blur-md z-10">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-gray-400 hover:text-emerald-400 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">ফিরে যান</span>
        </button>
        <h1 className="text-xl md:text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400 max-w-[60%] truncate">
          {title}
        </h1>
        <button
          onClick={downloadPDF}
          className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2 rounded-xl text-sm font-bold shadow-lg shadow-emerald-950/40 hover:opacity-90 transition-opacity"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">PDF ডাউনলোড</span>
        </button>
      </div>

      <div className="w-full max-w-4xl bg-[#131B2E] border border-gray-800/80 rounded-2xl shadow-2xl p-6 md:p-10 min-h-[600px] flex flex-col justify-between relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-[4px] bg-gradient-to-r from-emerald-500 via-cyan-500 to-purple-500" />

        <div className="prose prose-invert max-w-none mb-8">
          <ReactMarkdown
            remarkPlugins={[remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              h1: ({ children }: any) => (
                <h1 className="text-2xl md:text-3xl font-extrabold text-emerald-400 border-l-4 border-cyan-500 pl-3 my-6 tracking-wide leading-tight">
                  {children}
                </h1>
              ),
              h2: ({ children }: any) => (
                <h2 className="text-xl md:text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400 my-5">
                  {children}
                </h2>
              ),
              h3: ({ children }: any) => (
                <h3 className="text-lg md:text-xl font-semibold text-purple-400 my-4">
                  {children}
                </h3>
              ),
              p: ({ children }: any) => (
                <p className="text-base text-gray-300 leading-relaxed font-normal my-4 tracking-normal text-justify">
                  {children}
                </p>
              ),
              li: ({ children }: any) => (
                <li className="text-gray-300 my-1.5 leading-relaxed">
                  {children}
                </li>
              ),
              ul: ({ children }: any) => (
                <ul className="list-disc pl-6 my-3 space-y-1">{children}</ul>
              ),
              ol: ({ children }: any) => (
                <ol className="list-decimal pl-6 my-3 space-y-1">{children}</ol>
              ),
              strong: ({ children }: any) => (
                <strong className="text-yellow-400 font-bold bg-yellow-500/10 px-1.5 py-0.5 rounded border border-yellow-500/20 shadow-sm mx-0.5">
                  {children}
                </strong>
              ),
              em: ({ children }: any) => (
                <em className="text-cyan-300 not-italic font-medium">
                  {children}
                </em>
              ),
              blockquote: ({ children }: any) => (
                <div className="bg-[#1E294B]/60 border-l-4 border-purple-500 rounded-r-xl p-4 my-6 shadow-inner text-gray-200 italic">
                  {children}
                </div>
              ),
              table: ({ children }: any) => (
                <div className="overflow-x-auto my-5">
                  <table className="w-full border-collapse text-sm">
                    {children}
                  </table>
                </div>
              ),
              th: ({ children }: any) => (
                <th className="border border-gray-700 bg-[#1E294B]/70 px-3 py-2 text-left text-cyan-300 font-semibold">
                  {children}
                </th>
              ),
              td: ({ children }: any) => (
                <td className="border border-gray-800 px-3 py-2 text-gray-200">
                  {children}
                </td>
              ),
              code: ({ inline, className, children }: any) => (
                <code
                  className={
                    inline
                      ? "bg-gray-800 px-1.5 py-0.5 rounded text-cyan-300 text-[0.9em]"
                      : `block bg-[#090D1A] p-4 rounded-xl border border-gray-800 text-emerald-300 overflow-x-auto text-sm my-4 font-mono shadow-inner ${className ?? ""}`
                  }
                >
                  {children}
                </code>
              ),
              hr: () => <hr className="border-gray-800 my-6" />,
            }}
          >
            {pages[currentPage] || content}
          </ReactMarkdown>
        </div>

        {pages.length > 1 && (
          <div className="flex items-center justify-between border-t border-gray-800/60 pt-4 mt-auto">
            <button
              disabled={currentPage === 0}
              onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
              className="flex items-center gap-1 text-sm font-medium text-gray-400 hover:text-white disabled:opacity-30 disabled:hover:text-gray-400 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </button>
            <span className="text-xs text-gray-500 tracking-widest font-mono">
              PAGE {currentPage + 1} OF {pages.length}
            </span>
            <button
              disabled={currentPage === pages.length - 1}
              onClick={() =>
                setCurrentPage((prev) => Math.min(pages.length - 1, prev + 1))
              }
              className="flex items-center gap-1 text-sm font-medium text-gray-400 hover:text-white disabled:opacity-30 disabled:hover:text-gray-400 transition-colors"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LectureSheetViewer;
