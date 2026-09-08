// Maps each admission subject (Bengali name used by the admission engine) to
// the SAME chapter list students already see in the academic (board) section.
// This keeps subject → chapter → exam identical across both segments.
import { SUBJECTS } from "@/data/mockTestData";

export interface AdmissionChapter {
  id: string;        // stable cache key part
  name: string;      // Bengali chapter name
  paperName: string; // "১ম পত্র" / "২য় পত্র" etc.
}

export interface AdmissionSubjectCatalog {
  subject: string;   // Bengali subject name
  color: string;
  chapters: AdmissionChapter[];
}

// Admission subject name → academic subject id in mockTestData
const SUBJECT_TO_ACADEMIC: Record<string, string> = {
  "পদার্থবিজ্ঞান": "physics",
  "রসায়ন": "chemistry",
  "জীববিজ্ঞান": "biology",
  "উচ্চতর গণিত": "math",
  "ইংরেজি": "english",
};

// Subjects with no board-syllabus counterpart get an admission-standard topic list.
const EXTRA_CHAPTERS: Record<string, AdmissionChapter[]> = {
  "সাধারণ জ্ঞান": [
    { id: "gk-bd-history", name: "বাংলাদেশের ইতিহাস ও মুক্তিযুদ্ধ", paperName: "বাংলাদেশ বিষয়াবলি" },
    { id: "gk-bd-constitution", name: "সংবিধান ও রাষ্ট্রব্যবস্থা", paperName: "বাংলাদেশ বিষয়াবলি" },
    { id: "gk-bd-geo", name: "বাংলাদেশের ভূগোল ও অর্থনীতি", paperName: "বাংলাদেশ বিষয়াবলি" },
    { id: "gk-intl-org", name: "আন্তর্জাতিক সংস্থা ও চুক্তি", paperName: "আন্তর্জাতিক বিষয়াবলি" },
    { id: "gk-intl-current", name: "সাম্প্রতিক আন্তর্জাতিক ঘটনাবলি", paperName: "আন্তর্জাতিক বিষয়াবলি" },
    { id: "gk-science", name: "সাধারণ বিজ্ঞান ও প্রযুক্তি", paperName: "বিজ্ঞান ও প্রযুক্তি" },
    { id: "gk-health", name: "স্বাস্থ্য, পুষ্টি ও জনস্বাস্থ্য", paperName: "বিজ্ঞান ও প্রযুক্তি" },
  ],
};

export function getAdmissionChapters(subject: string): AdmissionSubjectCatalog {
  const academicId = SUBJECT_TO_ACADEMIC[subject];
  const academic = academicId ? SUBJECTS.find((s) => s.id === academicId) : undefined;
  if (academic) {
    const chapters: AdmissionChapter[] = academic.papers.flatMap((p) =>
      p.chapters.map((c) => ({ id: c.id, name: c.name, paperName: p.name })),
    );
    return { subject, color: academic.color, chapters };
  }
  return {
    subject,
    color: "var(--chart-2)",
    chapters: EXTRA_CHAPTERS[subject] ?? [],
  };
}
