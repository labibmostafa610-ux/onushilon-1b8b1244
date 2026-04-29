import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { ArrowLeft, BookOpen, Cog, Download } from "lucide-react";
import { engineeringBooks, type Book } from "@/data/booksData";
import { toDrivePreviewUrl, toDriveDownloadUrl } from "@/lib/driveUrl";

export const Route = createFileRoute("/resources/engineering")({
  head: () => ({
    meta: [
      { title: "ইঞ্জিনিয়ারিং প্রশ্ন ব্যাংক — অনুশীলন" },
      { name: "description", content: "বুয়েট, কুয়েট, রুয়েট, চুয়েট ভর্তি প্রস্তুতির কনসেপ্ট বুক ও মাস্টার প্রশ্ন ব্যাংক।" },
    ],
  }),
  component: EngineeringPage,
});

function EngineeringPage() {
  return (
    <PageShell title="ইঞ্জিনিয়ারিং প্রশ্ন ব্যাংক">
      <Link
        to="/resources"
        className="mb-4 inline-flex items-center gap-2 text-[18px] font-semibold text-brand hover:opacity-80"
      >
        <ArrowLeft className="h-4 w-4" /> রিসোর্স লাইব্রেরি
      </Link>

      <section
        className="mb-6 rounded-2xl border-2 bg-card/50 p-4"
        style={{ borderColor: "color-mix(in oklab, var(--chart-3) 40%, transparent)" }}
      >
        <div className="mb-4 flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{
              background: "color-mix(in oklab, var(--chart-3) 18%, transparent)",
              color: "var(--chart-3)",
            }}
          >
            <Cog className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[20px] font-bold text-foreground leading-tight">
              কনসেপ্ট বুক ও Q.B.
            </p>
            <p className="text-[18px] text-muted-foreground leading-snug">
              {engineeringBooks.length.toLocaleString("bn-BD")} টি বই
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {engineeringBooks.map((b) => (
            <BookCard key={b.id} book={b} />
          ))}
        </div>
      </section>
    </PageShell>
  );
}

function BookCard({ book: b }: { book: Book }) {
  const isUsable = !!b.pdf_url && b.pdf_url !== "#";
  const previewUrl = isUsable ? toDrivePreviewUrl(b.pdf_url) : "#";
  const downloadUrl = isUsable ? toDriveDownloadUrl(b.pdf_url) : "#";
  return (
    <div className="group overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:shadow-none dark:hover:shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--brand)_25%,transparent)]">
      <div
        className="relative flex aspect-[3/4] flex-col justify-between p-3 text-white"
        style={{
          background: `linear-gradient(160deg, ${b.color}, color-mix(in oklab, ${b.color} 55%, black))`,
        }}
      >
        <div className="flex items-start justify-between">
          <BookOpen className="h-4 w-4 opacity-80" />
          {b.paper && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
              {b.paper}
            </span>
          )}
        </div>
        <div>
          <p className="text-sm font-bold leading-tight text-balance drop-shadow-sm">{b.subject}</p>
          {b.paper && <p className="mt-0.5 text-[11px] font-medium opacity-90">{b.paper}</p>}
        </div>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-black/25" />
      </div>
      <div className="flex items-center gap-1.5 p-2.5">
        <a
          href={previewUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!isUsable}
          onClick={(e) => { if (!isUsable) e.preventDefault(); }}
          className={"flex-1 rounded-lg bg-brand px-2 py-1.5 text-center text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-90 " + (!isUsable ? "pointer-events-none opacity-50" : "")}
        >
          পড়ুন
        </a>
        <a
          href={downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${b.fullTitle} ডাউনলোড করুন`}
          aria-disabled={!isUsable}
          onClick={(e) => { if (!isUsable) e.preventDefault(); }}
          className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground " + (!isUsable ? "pointer-events-none opacity-50" : "")}
        >
          <Download className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
