import { useEffect, useRef, useState } from "react";
import { Brain, X, Send, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { marked } from "marked";
import katex from "katex";
import "katex/dist/katex.min.css";
import { askOnushilonAi } from "@/lib/onushilonAi.functions";
import { toast } from "sonner";
import { isGeminiAbortError, useGeminiRequestGate } from "@/hooks/useGeminiRequestGate";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

function renderMathMarkdown(src: string): string {
  // Extract math, replace with placeholders, then markdown-render, then re-inject KaTeX HTML.
  const tokens: string[] = [];
  const placeholder = (i: number) => `\u0000MATH${i}\u0000`;
  const withPlaceholders = src.replace(
    /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g,
    (_m, b1, b2, i1, i2) => {
      const block = b1 ?? b2;
      const inline = i1 ?? i2;
      const expr = (block ?? inline ?? "").trim();
      const display = block !== undefined;
      let html = "";
      try {
        html = katex.renderToString(expr, {
          displayMode: display,
          throwOnError: false,
          strict: "ignore",
          output: "html",
        });
      } catch {
        html = expr;
      }
      tokens.push(html);
      return placeholder(tokens.length - 1);
    },
  );
  let html = marked.parse(withPlaceholders, { async: false, breaks: true, gfm: true }) as string;
  html = html.replace(/\u0000MATH(\d+)\u0000/g, (_m, i) => tokens[Number(i)] ?? "");
  return html;
}

export function OnushilonAiFab() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(false);
  const ask = useServerFn(askOnushilonAi);
  const runGeminiRequest = useGeminiRequestGate();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const next: ChatMsg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const { answer } = await runGeminiRequest("onushilon-ai-chat", (signal) =>
        ask({ data: { messages: next.slice(-20) }, signal }),
      );
      setMessages((m) => [...m, { role: "assistant", content: answer }]);
    } catch (err) {
      if (isGeminiAbortError(err)) return;
      console.error("[onushilon-ai]", err);
      toast.error("AI সাড়া দিচ্ছে না। আবার চেষ্টা করো।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <button
        type="button"
        aria-label="অনূশীলন AI খোলো"
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-4 z-[9999] flex items-center gap-2 pl-2 pr-4 py-2 text-white shadow-2xl transition-transform duration-200 hover:scale-105 active:scale-95 pointer-events-auto md:bottom-28 md:right-6"
        style={{
          background: "linear-gradient(135deg, #6d28d9 0%, #0891b2 100%)",
          borderRadius: "9999px",
          boxShadow: "0 10px 30px -5px rgba(109,40,217,0.55), 0 0 0 1px rgba(255,255,255,0.08) inset",
        }}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
          <Brain className="h-6 w-6 text-white" strokeWidth={2.2} />
        </div>
        <span className="text-sm font-bold tracking-tight text-white">অনূশীলন AI</span>
      </button>

      {/* Overlay */}
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-center">
          <div className="flex h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-black text-white shadow-2xl md:h-[85vh] md:rounded-2xl">
            {/* Header */}
            <div
              className="flex items-center justify-between border-b border-white/10 px-4 py-3"
              style={{ background: "linear-gradient(90deg, rgba(109,40,217,0.25), rgba(8,145,178,0.25))" }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ background: "linear-gradient(135deg, #6d28d9, #0891b2)" }}
                >
                  <Brain className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="text-base font-bold" style={{ color: "#67e8f9" }}>
                    অনূশীলন AI
                  </div>
                  <div className="text-xs text-white/60">তোমার ব্যক্তিগত শিক্ষাসহায়ক</div>
                </div>
              </div>
              <button
                type="button"
                aria-label="বন্ধ করো"
                onClick={() => setOpen(false)}
                className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto bg-black px-4 py-4">
              {messages.length === 0 && (
                <div className="mx-auto mt-10 max-w-md text-center">
                  <div
                    className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full"
                    style={{ background: "linear-gradient(135deg, #6d28d9, #0891b2)" }}
                  >
                    <Brain className="h-8 w-8 text-white" />
                  </div>
                  <h3 className="mb-2 text-lg font-bold" style={{ color: "#c4b5fd" }}>
                    সমস্যা লিখো — সমাধান পাও ধাপে ধাপে
                  </h3>
                  <p className="text-sm text-white/70">
                    Physics, Chemistry, Math, Biology, ICT, বাংলা, English — যেকোনো HSC প্রশ্ন,
                    উদ্দীপক বা concept ব্যাখ্যা চাও।
                  </p>
                </div>
              )}

              <div className="space-y-4">
                {messages.map((m, idx) => (
                  <MessageBubble key={idx} msg={m} />
                ))}
                {loading && (
                  <div className="flex items-center gap-2 text-sm text-white/70">
                    <Loader2 className="h-4 w-4 animate-spin" style={{ color: "#67e8f9" }} />
                    অনূশীলন AI ভাবছে…
                  </div>
                )}
              </div>
            </div>

            {/* Composer */}
            <div className="border-t border-white/10 bg-black p-3">
              <div className="flex items-end gap-2 rounded-xl border border-white/15 bg-white/5 p-2 focus-within:border-cyan-400/60">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  rows={1}
                  placeholder="তোমার প্রশ্ন লিখো…"
                  className="max-h-40 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={loading || !input.trim()}
                  aria-label="পাঠাও"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white transition disabled:opacity-40"
                  style={{ background: "linear-gradient(135deg, #6d28d9, #0891b2)" }}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-2 px-1 text-[11px] text-white/40">
                Powered by Gemini · NCTB-aligned HSC mentor
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MessageBubble({ msg }: { msg: ChatMsg }) {
  const isUser = msg.role === "user";
  if (isUser) {
    return (
      <div className="flex justify-end">
        <div
          className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm px-4 py-2 text-sm text-white"
          style={{ background: "linear-gradient(135deg, #6d28d9, #0891b2)" }}
        >
          {msg.content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex justify-start">
      <div
        className="onushilon-ai-md max-w-[92%] rounded-2xl rounded-bl-sm border border-white/10 bg-black px-4 py-3 text-sm text-white"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: renderMathMarkdown(msg.content) }}
      />
    </div>
  );
}
