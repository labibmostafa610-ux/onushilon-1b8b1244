import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SUBJECTS } from "@/data/mockTestData";
import { supabaseLovable as supabase } from "@/integrations/supabase/lovable-cloud";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { FileText, Upload, Loader2, Trash2, Download } from "lucide-react";

export const Route = createFileRoute("/admin/notes")({
  head: () => ({ meta: [{ title: "Notes PDF — Admin" }] }),
  component: NotesAdminPage,
});

interface NoteRow {
  id: string;
  subject_id: string;
  paper_id: string;
  chapter_id: string;
  title: string;
  description: string | null;
  pdf_url: string;
  storage_path: string;
  created_at: string;
}

function NotesAdminPage() {
  const { user } = useAuth();
  const [subjectId, setSubjectId] = useState(SUBJECTS[0].id);
  const subject = useMemo(() => SUBJECTS.find((s) => s.id === subjectId)!, [subjectId]);
  const [paperId, setPaperId] = useState(subject.papers[0].id);
  const paper = useMemo(
    () => subject.papers.find((p) => p.id === paperId) ?? subject.papers[0],
    [subject, paperId],
  );
  const [chapterId, setChapterId] = useState(paper.chapters[0].id);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const loadNotes = useCallback(async () => {
    setLoadingList(true);
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setNotes((data as NoteRow[]) ?? []);
    setLoadingList(false);
  }, []);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  function onSubjectChange(id: string) {
    const s = SUBJECTS.find((x) => x.id === id)!;
    setSubjectId(id);
    setPaperId(s.papers[0].id);
    setChapterId(s.papers[0].chapters[0].id);
  }
  function onPaperChange(id: string) {
    const p = subject.papers.find((x) => x.id === id) ?? subject.papers[0];
    setPaperId(id);
    setChapterId(p.chapters[0].id);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return toast.error("Pick a PDF first");
    if (!title.trim()) return toast.error("Title is required");
    setBusy(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${subjectId}/${paperId}/${chapterId}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("notes-pdfs")
        .upload(path, file, { contentType: "application/pdf", upsert: false });
      if (upErr) throw new Error("Upload failed: " + upErr.message);

      const { data: pub } = supabase.storage.from("notes-pdfs").getPublicUrl(path);

      const { error: insErr } = await supabase.from("notes").insert({
        subject_id: subjectId,
        paper_id: paperId,
        chapter_id: chapterId,
        title: title.trim(),
        description: description.trim() || null,
        pdf_url: pub.publicUrl,
        storage_path: path,
        uploaded_by: user?.id ?? null,
      });
      if (insErr) throw new Error("Save failed: " + insErr.message);

      toast.success("Note uploaded!");
      setTitle("");
      setDescription("");
      setFile(null);
      void loadNotes();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "Failed to upload");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(note: NoteRow) {
    if (!confirm(`Delete "${note.title}"?`)) return;
    try {
      await supabase.storage.from("notes-pdfs").remove([note.storage_path]);
      const { error } = await supabase.from("notes").delete().eq("id", note.id);
      if (error) throw error;
      toast.success("Deleted");
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
    } catch (e: any) {
      toast.error(e?.message ?? "Delete failed");
    }
  }

  async function handleDownload(note: NoteRow) {
    const { data, error } = await supabase.storage
      .from("notes-pdfs")
      .createSignedUrl(note.storage_path, 60 * 60);
    if (error || !data) return toast.error(error?.message ?? "Could not get URL");
    window.open(data.signedUrl, "_blank");
  }

  const chapterName = (n: NoteRow) => {
    const s = SUBJECTS.find((x) => x.id === n.subject_id);
    const p = s?.papers.find((x) => x.id === n.paper_id);
    const c = p?.chapters.find((x) => x.id === n.chapter_id);
    return `${s?.name ?? n.subject_id} · ${p?.name ?? n.paper_id} · ${c?.name ?? n.chapter_id}`;
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Notes PDF Upload</h1>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Pick a chapter, give the note a title, and upload the PDF. Students will be able to
          download it from the notes section.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-border bg-card p-5"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Subject">
            <select
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
              value={subjectId}
              onChange={(e) => onSubjectChange(e.target.value)}
              disabled={busy}
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Paper">
            <select
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
              value={paperId}
              onChange={(e) => onPaperChange(e.target.value)}
              disabled={busy}
            >
              {subject.papers.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Chapter">
            <select
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              disabled={busy}
            >
              {paper.chapters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Title">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Chapter 1 — Class Notes"
            maxLength={200}
            disabled={busy}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
          />
        </Field>

        <Field label="Description (optional)">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={500}
            disabled={busy}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-[14px]"
          />
        </Field>

        <Field label="PDF file">
          <label
            className={
              "flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-background px-4 py-8 text-[14px] text-muted-foreground transition-colors hover:bg-accent/30 " +
              (busy ? "pointer-events-none opacity-50" : "")
            }
          >
            <Upload className="h-4 w-4" />
            {file ? file.name : "Click to choose a PDF"}
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={busy}
            />
          </label>
        </Field>

        <button
          type="submit"
          disabled={busy || !file || !title.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-brand px-5 py-3 text-[15px] font-semibold text-brand-foreground shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {busy ? "Uploading…" : "Upload note"}
        </button>
      </form>

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold text-foreground">
          <FileText className="h-4 w-4 text-muted-foreground" />
          Uploaded notes ({notes.length})
        </h2>
        {loadingList ? (
          <p className="text-[13px] text-muted-foreground">Loading…</p>
        ) : notes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-[13px] text-muted-foreground">
            No notes yet. Upload your first PDF above.
          </p>
        ) : (
          <ul className="space-y-2">
            {notes.map((n) => (
              <li
                key={n.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-foreground">{n.title}</p>
                  <p className="text-[12px] text-muted-foreground">{chapterName(n)}</p>
                  {n.description && (
                    <p className="mt-1 text-[12px] text-muted-foreground">{n.description}</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    onClick={() => handleDownload(n)}
                    className="rounded-md border border-border p-2 text-muted-foreground hover:bg-accent/40 hover:text-foreground"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(n)}
                    className="rounded-md border border-destructive/40 p-2 text-destructive hover:bg-destructive/10"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
