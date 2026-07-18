import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, BookOpen, Users, X, Sparkles } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle, SheetClose } from "@/components/ui/sheet";

const menuItems = [
  {
    to: "/resources",
    icon: BookOpen,
    label: "রিসোর্স",
    description: "বই, নোট ও পিডিএফ",
    tone: "#10b981",
  },
  {
    to: "/teachers-content",
    icon: Users,
    label: "শিক্ষকের বিষয়বস্তু",
    description: "টিচার্স কন্টেন্ট ও লেকচার",
    tone: "#6366f1",
  },
] as const;

export function SideMenu() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="মেনু খুলুন"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border/60 bg-card/60 text-foreground transition-all hover:bg-card active:scale-95"
        >
          <Menu className="h-5 w-5" strokeWidth={2.4} />
        </button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-[86%] max-w-sm border-r border-border/60 bg-background/80 p-0 backdrop-blur-2xl"
      >
        <div className="flex h-full flex-col">
          <SheetHeader className="border-b border-border/60 px-5 py-4">
            <div className="flex items-center justify-between">
              <SheetTitle className="flex items-center gap-2 text-left text-lg font-extrabold">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    background: "color-mix(in oklab, #6366f1 20%, transparent)",
                    color: "#6366f1",
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                মেনু
              </SheetTitle>
              <SheetClose asChild>
                <button
                  type="button"
                  aria-label="বন্ধ করুন"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </SheetClose>
            </div>
          </SheetHeader>

          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <ul className="space-y-2">
              {menuItems.map(({ to, icon: Icon, label, description, tone }) => (
                <li key={to}>
                  <Link
                    to={to}
                    onClick={() => setOpen(false)}
                    className="group flex items-center gap-3 rounded-2xl border border-border/50 bg-card/50 p-3 transition-all hover:border-border hover:bg-card active:scale-[0.98]"
                  >
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105"
                      style={{
                        background: `color-mix(in oklab, ${tone} 18%, transparent)`,
                        color: tone,
                        boxShadow: `0 0 20px -6px ${tone}`,
                      }}
                    >
                      <Icon className="h-5 w-5" strokeWidth={2.3} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-bold leading-tight text-foreground">{label}</p>
                      <p className="mt-0.5 truncate text-[12px] leading-snug text-muted-foreground">
                        {description}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="border-t border-border/60 px-5 py-3">
            <p className="text-center text-[11px] text-muted-foreground">অনুশীলন · তোমার প্রস্তুতি সহায়ক</p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
