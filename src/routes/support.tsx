import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { PageShell } from "@/components/PageShell";
import { RequireAuth } from "@/components/RequireAuth";
import { ArrowLeft, Mail, MessageSquare, Send, Copy, Check } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const SUPPORT_EMAIL = "usersupport989@gmail.com";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "সাহায্য ও সাপোর্ট — অনুশীলন" },
      { name: "description", content: "অনুশীলন টিমের সাথে যোগাযোগ করো।" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <SupportPage />
    </RequireAuth>
  ),
});

function SupportPage() {
  const { user } = useAuth();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const fromEmail = user?.email || "";

  const mailtoHref = useMemo(() => {
    const params = new URLSearchParams();
    if (subject.trim()) params.set("subject", subject.trim());
    const bodyParts: string[] = [];
    if (message.trim()) bodyParts.push(message.trim());
    bodyParts.push("");
    bodyParts.push("---");
    if (fromEmail) bodyParts.push(`From: ${fromEmail}`);
    params.set("body", bodyParts.join("\n"));
    return `mailto:${SUPPORT_EMAIL}?${params.toString()}`;
  }, [subject, message, fromEmail]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      toast.error("অনুগ্রহ করে একটি বিষয় (Subject) লিখো");
      return;
    }
    if (!message.trim()) {
      toast.error("অনুগ্রহ করে তোমার সমস্যা বা মেসেজ লিখো");
      return;
    }
    if (typeof window !== "undefined") {
      window.location.href = mailtoHref;
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      toast.success("ইমেইল কপি হয়েছে");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

  return (
    <PageShell title="সাহায্য ও সাপোর্ট">
      {/* Back link */}
      <Link
        to="/profile"
        className="mb-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        প্রোফাইলে ফিরে যাও
      </Link>

      {/* Recipient card */}
      <section
        className="mb-5 rounded-2xl border-2 bg-card p-4"
        style={{ borderColor: "color-mix(in oklab, var(--brand) 45%, transparent)" }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ background: "#22c55e" }}
          >
            <Mail className="h-5 w-5" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
              সাপোর্ট ইমেইল
            </p>
            <div className="mt-1 flex items-center gap-2">
              <p className="truncate text-[15px] font-bold text-foreground">
                {SUPPORT_EMAIL}
              </p>
              <button
                type="button"
                onClick={handleCopyEmail}
                aria-label="ইমেইল কপি করো"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background/40 text-muted-foreground transition-colors hover:text-foreground"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">
              নিচের ফর্ম পূরণ করে সরাসরি আমাদের কাছে মেসেজ পাঠাও।
            </p>
          </div>
        </div>
      </section>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-foreground">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-md text-white"
              style={{ background: "#3b82f6" }}
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </span>
            বিষয় (Subject)
          </label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="যেমন: লগইন সমস্যা / প্রশ্ন ভুল / অন্যান্য"
            className="h-11 text-[15px]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[13px] font-semibold text-foreground">
            তোমার মেসেজ
          </label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="তোমার সমস্যা বা মতামত বিস্তারিতভাবে লিখো…"
            className="min-h-[160px] text-[15px]"
          />
        </div>

        {fromEmail ? (
          <p className="text-[12px] text-muted-foreground">
            <span className="font-semibold text-foreground">From:</span>{" "}
            {fromEmail}
          </p>
        ) : null}

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-[16px] font-bold text-brand-foreground shadow-md transition-transform hover:scale-[1.01] active:scale-[0.99]"
        >
          <Send className="h-4 w-4" />
          মেসেজ পাঠাও
        </button>

        <p className="text-center text-[12px] text-muted-foreground">
          “মেসেজ পাঠাও” চাপলে তোমার ডিভাইসের মেইল অ্যাপ খুলবে।
        </p>
      </form>
    </PageShell>
  );
}
