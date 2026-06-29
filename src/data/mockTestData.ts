// Mock Test data: subjects -> papers -> chapters -> MCQs
// Quantity rule: 25 for Science subjects (Physics/Chem/Bio/Math/ICT),
// 30 for Bangla/English. Each MCQ = 1 minute.
//
// Chapter lists are synced with the HSC Academic Books in `src/data/booksData.ts`
// and reflect the full board syllabus (১ম পত্র + ২য় পত্র).

export interface MCQ {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface Chapter {
  id: string;
  name: string;
  questions: MCQ[];
}

export interface Paper {
  id: string;
  name: string; // e.g. "১ম পত্র"
  chapters: Chapter[];
}

export interface Subject {
  id: string;
  name: string;
  color: string; // css var
  category: "science" | "arts" | "common"; // common = available to both groups
  quota: 25 | 30;
  papers: Paper[];
}

// ---------- helper to fabricate a 12-question pool per chapter ----------
function pool(prefix: string, topic: string): MCQ[] {
  return Array.from({ length: 12 }).map((_, i) => {
    const n = i + 1;
    return {
      id: `${prefix}-q${n}`,
      question: `${topic} সম্পর্কিত প্রশ্ন ${n}: নিচের কোনটি সঠিক?`,
      options: [
        `${topic} এর বৈশিষ্ট্য (ক)`,
        `${topic} এর বৈশিষ্ট্য (খ)`,
        `${topic} এর বৈশিষ্ট্য (গ)`,
        `${topic} এর বৈশিষ্ট্য (ঘ)`,
      ],
      correctIndex: (i % 4) as 0 | 1 | 2 | 3,
      explanation: `${topic} অধ্যায়ের মূল ধারণা অনুযায়ী সঠিক উত্তর হলো অপশন ${["i", "ii", "iii", "iv"][i % 4]}। এটি ${topic} এর সংজ্ঞা ও প্রয়োগ থেকে সরাসরি আসে।`,
    } satisfies MCQ;
  });
}

function ch(id: string, name: string): Chapter {
  return { id, name, questions: pool(id, name) };
}

// ===================== SUBJECTS =====================
// All chapter lists below match HSC NCTB syllabus (board curriculum).

export const SUBJECTS: Subject[] = [
  // ---------- Common (both Science & Arts) ----------
  {
    id: "bangla",
    name: "বাংলা",
    color: "var(--chart-5)",
    category: "common",
    quota: 30,
    papers: [
      {
        id: "bangla-1",
        name: "১ম পত্র",
        chapters: [
          // গদ্য (HSC 2026 NCTB — ১২টি)
          ch("bn1-g1", "গদ্য: অপরিচিতা — রবীন্দ্রনাথ ঠাকুর"),
          ch("bn1-g2", "গদ্য: বিলাসী — শরৎচন্দ্র চট্টোপাধ্যায়"),
          ch("bn1-g3", "গদ্য: আমার পথ — কাজী নজরুল ইসলাম"),
          ch("bn1-g4", "গদ্য: মানব-কল্যাণ — আবুল ফজল"),
          ch("bn1-g5", "গদ্য: বায়ান্নর দিনগুলো — শেখ মুজিবুর রহমান"),
          ch("bn1-g6", "গদ্য: রেনকোট — আখতারুজ্জামান ইলিয়াস"),
          ch("bn1-g7", "গদ্য: মহাজাগতিক কিউরেটর — মুহম্মদ জাফর ইকবাল"),
          ch("bn1-g8", "গদ্য: নেকলেস — গি দ্য মোপাসাঁ"),
          ch("bn1-g9", "গদ্য: বাঙ্গালাহ্‌ নব্য লেখকদিগের প্রতি নিবেদন — বঙ্কিমচন্দ্র চট্টোপাধ্যায়"),
          ch("bn1-g10", "গদ্য: অর্ধাঙ্গী — রোকেয়া সাখাওয়াত হোসেন"),
          ch("bn1-g11", "গদ্য: জীবন ও বৃক্ষ — মোতাহের হোসেন চৌধুরী"),
          ch("bn1-g12", "গদ্য: গন্তব্য কাবুল — সৈয়দ মুজতবা আলী"),
          // পদ্য (HSC 2026 NCTB — ১২টি)
          ch("bn1-p1", "পদ্য: সোনার তরী — রবীন্দ্রনাথ ঠাকুর"),
          ch("bn1-p2", "পদ্য: বিদ্রোহী — কাজী নজরুল ইসলাম"),
          ch("bn1-p3", "পদ্য: তাহারেই পড়ে মনে — সুফিয়া কামাল"),
          ch("bn1-p4", "পদ্য: ১৮ বছর বয়স — সুকান্ত ভট্টাচার্য"),
          ch("bn1-p5", "পদ্য: ফেব্রুয়ারি ১৯৬৯ — শামসুর রাহমান"),
          ch("bn1-p6", "পদ্য: নূরলদীনের কথা মনে পড়ে যায় — সৈয়দ শামসুল হক"),
          ch("bn1-p7", "পদ্য: বিভীষণের প্রতি মেঘনাদ — মাইকেল মধুসূদন দত্ত"),
          ch("bn1-p8", "পদ্য: পদ্মা — ফররুখ আহমদ"),
          ch("bn1-p9", "পদ্য: প্রতিদান — জসীমউদ্‌দীন"),
          ch("bn1-p10", "পদ্য: রানার — সুকান্ত ভট্টাচার্য"),
          ch("bn1-p11", "পদ্য: আমি কিংবদন্তির কথা বলছি — আবু জাফর ওবায়দুল্লাহ"),
          ch("bn1-p12", "পদ্য: রক্তে আমার অনাদি অস্থি — দিলওয়ার"),
          // সহপাঠ (২টি)
          ch("bn1-u1", "উপন্যাস: লালসালু — সৈয়দ ওয়ালীউল্লাহ্"),
          ch("bn1-n1", "নাটক: সিরাজউদ্দৌলা — সিকান্দার আবু জাফর"),
        ],
      },
      {
        id: "bangla-2",
        name: "২য় পত্র",
        chapters: [
          ch("bn2-c1", "ভাষা ও বাংলা ভাষা"),
          ch("bn2-c2", "ব্যাকরণ — ধ্বনিতত্ত্ব"),
          ch("bn2-c3", "বর্ণ ও বর্ণমালা"),
          ch("bn2-c4", "শব্দ ও পদ"),
          ch("bn2-c5", "বাংলা উচ্চারণের নিয়ম"),
          ch("bn2-c6", "বানান শুদ্ধি"),
          ch("bn2-c7", "বাক্য প্রকরণ"),
          ch("bn2-c8", "সমাস"),
          ch("bn2-c9", "প্রত্যয়"),
          ch("bn2-c10", "উপসর্গ"),
          ch("bn2-c11", "কারক ও বিভক্তি"),
          ch("bn2-c12", "পারিভাষিক শব্দ"),
          ch("bn2-c13", "বাগধারা ও প্রবাদ-প্রবচন"),
        ],
      },
    ],
  },
  {
    id: "english",
    name: "ইংরেজি",
    color: "var(--chart-2)",
    category: "common",
    quota: 30,
    papers: [
      {
        id: "english-1",
        name: "1st Paper",
        chapters: [
          ch("en1-c1", "People or Institutions Making History"),
          ch("en1-c2", "Relationships"),
          ch("en1-c3", "Youthful Achievers"),
          ch("en1-c4", "Tales of Human Spirit"),
          ch("en1-c5", "Adversity and Courage"),
          ch("en1-c6", "Education and Life"),
          ch("en1-c7", "Human Rights"),
          ch("en1-c8", "Peace and Conflict"),
          ch("en1-c9", "Dreams"),
          ch("en1-c10", "Lifestyle"),
          ch("en1-c11", "Seen Comprehension"),
          ch("en1-c12", "Unseen Comprehension"),
          ch("en1-c13", "Vocabulary"),
          ch("en1-c14", "Information Transfer & Summary"),
        ],
      },
      {
        id: "english-2",
        name: "2nd Paper",
        chapters: [
          ch("en2-c1", "Parts of Speech"),
          ch("en2-c2", "Tense"),
          ch("en2-c3", "Right Form of Verbs"),
          ch("en2-c4", "Subject-Verb Agreement"),
          ch("en2-c5", "Narration"),
          ch("en2-c6", "Voice Change"),
          ch("en2-c7", "Transformation of Sentences"),
          ch("en2-c8", "Conditional Sentences"),
          ch("en2-c9", "Preposition"),
          ch("en2-c10", "Linkers / Connectors"),
          ch("en2-c11", "Modifier"),
          ch("en2-c12", "Punctuation & Capitalization"),
          ch("en2-c13", "Translation"),
          ch("en2-c14", "Composition / Writing"),
        ],
      },
    ],
  },

  // ---------- Science only ----------
  {
    id: "physics",
    name: "পদার্থবিজ্ঞান",
    color: "var(--chart-4)",
    category: "science",
    quota: 25,
    papers: [
      {
        id: "phy-1",
        name: "১ম পত্র",
        chapters: [
          ch("phy1-c1", "ভৌত জগৎ ও পরিমাপ"),
          ch("phy1-c2", "ভেক্টর"),
          ch("phy1-c3", "গতিবিদ্যা"),
          ch("phy1-c4", "নিউটনীয় বলবিদ্যা"),
          ch("phy1-c5", "কাজ, শক্তি ও ক্ষমতা"),
          ch("phy1-c6", "মহাকর্ষ ও অভিকর্ষ"),
          ch("phy1-c7", "পদার্থের গাঠনিক ধর্ম"),
          ch("phy1-c8", "পর্যাবৃত্ত গতি"),
          ch("phy1-c9", "তরঙ্গ"),
          ch("phy1-c10", "আদর্শ গ্যাস ও গ্যাসের গতিতত্ত্ব"),
        ],
      },
      {
        id: "phy-2",
        name: "২য় পত্র",
        chapters: [
          ch("phy2-c1", "তাপগতিবিদ্যা"),
          ch("phy2-c2", "স্থির তড়িৎ"),
          ch("phy2-c3", "চল তড়িৎ"),
          ch("phy2-c4", "চুম্বক ক্ষেত্র ও চৌম্বক ধর্ম"),
          ch("phy2-c5", "তড়িৎচুম্বকীয় আবেশ ও পরিবর্তী প্রবাহ"),
          ch("phy2-c6", "জ্যামিতিক আলোকবিজ্ঞান"),
          ch("phy2-c7", "ভৌত আলোকবিজ্ঞান"),
          ch("phy2-c8", "আধুনিক পদার্থবিজ্ঞানের সূচনা"),
          ch("phy2-c9", "পরমাণুর মডেল ও নিউক্লিয়ার পদার্থবিজ্ঞান"),
          ch("phy2-c10", "সেমিকন্ডাক্টর ও ইলেকট্রনিক্স"),
          ch("phy2-c11", "জ্যোতির্বিজ্ঞান"),
        ],
      },
    ],
  },
  {
    id: "chemistry",
    name: "রসায়ন",
    color: "var(--chart-1)",
    category: "science",
    quota: 25,
    papers: [
      {
        id: "chem-1",
        name: "১ম পত্র",
        chapters: [
          ch("chem1-c1", "ল্যাবরেটরির নিরাপদ ব্যবহার"),
          ch("chem1-c2", "গুণগত রসায়ন"),
          ch("chem1-c3", "মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন"),
          ch("chem1-c4", "রাসায়নিক পরিবর্তন"),
          ch("chem1-c5", "কর্মমুখী রসায়ন"),
        ],
      },
      {
        id: "chem-2",
        name: "২য় পত্র",
        chapters: [
          ch("chem2-c1", "পরিবেশ রসায়ন"),
          ch("chem2-c2", "জৈব রসায়ন"),
          ch("chem2-c3", "পরিমাণগত রসায়ন"),
          ch("chem2-c4", "তড়িৎ রসায়ন"),
          ch("chem2-c5", "অর্থনৈতিক রসায়ন"),
        ],
      },
    ],
  },
  {
    id: "biology",
    name: "জীববিজ্ঞান",
    color: "var(--chart-1)",
    category: "science",
    quota: 25,
    papers: [
      {
        id: "bio-1",
        name: "১ম পত্র",
        chapters: [
          ch("bio1-c1", "কোষ ও এর গঠন"),
          ch("bio1-c2", "কোষ বিভাজন"),
          ch("bio1-c3", "কোষ রসায়ন"),
          ch("bio1-c4", "অণুজীব"),
          ch("bio1-c5", "শৈবাল ও ছত্রাক"),
          ch("bio1-c6", "ব্রায়োফাইটা ও টেরিডোফাইটা"),
          ch("bio1-c7", "নগ্নবীজী ও আবৃতবীজী উদ্ভিদ"),
          ch("bio1-c8", "টিস্যু ও টিস্যুতন্ত্র"),
          ch("bio1-c9", "উদ্ভিদ শারীরতত্ত্ব"),
          ch("bio1-c10", "উদ্ভিদ প্রজনন"),
          ch("bio1-c11", "জীবপ্রযুক্তি"),
          ch("bio1-c12", "জীবের পরিবেশ, বিস্তার ও সংরক্ষণ"),
        ],
      },
      {
        id: "bio-2",
        name: "২য় পত্র",
        chapters: [
          ch("bio2-c1", "প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস"),
          ch("bio2-c2", "প্রাণীর পরিচিতি (হাইড্রা, ঘাসফড়িং, রুই মাছ)"),
          ch("bio2-c3", "মানব শারীরতত্ত্ব — পরিপাক ও শোষণ"),
          ch("bio2-c4", "রক্ত ও সংবহন"),
          ch("bio2-c5", "শ্বসন ও শ্বাসক্রিয়া"),
          ch("bio2-c6", "বর্জ্য ও নিষ্কাশন"),
          ch("bio2-c7", "চলন ও অঙ্গচালনা"),
          ch("bio2-c8", "সমন্বয় ও নিয়ন্ত্রণ (স্নায়ুতন্ত্র)"),
          ch("bio2-c9", "মানব জীবনের ধারাবাহিকতা (প্রজনন)"),
          ch("bio2-c10", "মানবদেহের প্রতিরক্ষা"),
          ch("bio2-c11", "জিনতত্ত্ব ও বিবর্তন"),
        ],
      },
    ],
  },
  {
    id: "math",
    name: "উচ্চতর গণিত",
    color: "var(--chart-3)",
    category: "science",
    quota: 25,
    papers: [
      {
        id: "math-1",
        name: "১ম পত্র",
        chapters: [
          ch("math1-c1", "ম্যাট্রিক্স ও নির্ণায়ক"),
          ch("math1-c2", "ভেক্টর"),
          ch("math1-c3", "সরলরেখা"),
          ch("math1-c4", "বৃত্ত"),
          ch("math1-c5", "বিন্যাস ও সমাবেশ"),
          ch("math1-c6", "ত্রিকোণমিতিক অনুপাত"),
          ch("math1-c7", "সংযুক্ত কোণের ত্রিকোণমিতিক অনুপাত"),
          ch("math1-c8", "ফাংশন ও ফাংশনের লেখচিত্র"),
          ch("math1-c9", "অন্তরীকরণ"),
          ch("math1-c10", "যোগজীকরণ"),
        ],
      },
      {
        id: "math-2",
        name: "২য় পত্র",
        chapters: [
          ch("math2-c1", "বাস্তব সংখ্যা ও অসমতা"),
          ch("math2-c2", "যোগাশ্রয়ী প্রোগ্রাম (Linear Programming)"),
          ch("math2-c3", "জটিল সংখ্যা"),
          ch("math2-c4", "বহুপদী ও বহুপদী সমীকরণ"),
          ch("math2-c5", "দ্বিপদী বিস্তৃতি"),
          ch("math2-c6", "বিপরীত ত্রিকোণমিতিক ফাংশন ও ত্রিকোণমিতিক সমীকরণ"),
          ch("math2-c7", "কনিক"),
          ch("math2-c8", "স্থিতিবিদ্যা"),
          ch("math2-c9", "গতিবিদ্যা"),
          ch("math2-c10", "বিস্তার পরিমাপ ও সম্ভাবনা"),
        ],
      },
    ],
  },
  {
    id: "ict",
    name: "আইসিটি",
    color: "var(--chart-2)",
    category: "common",
    quota: 25,
    papers: [
      {
        id: "ict-1",
        name: "মূল",
        chapters: [
          ch("ict-c1", "তথ্য ও যোগাযোগ প্রযুক্তি: বিশ্ব ও বাংলাদেশ প্রেক্ষিত"),
          ch("ict-c2", "কমিউনিকেশন সিস্টেম ও নেটওয়ার্কিং"),
          ch("ict-c3", "সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস"),
          ch("ict-c4", "ওয়েব ডিজাইন পরিচিতি ও HTML"),
          ch("ict-c5", "প্রোগ্রামিং ভাষা"),
          ch("ict-c6", "ডেটাবেজ ম্যানেজমেন্ট সিস্টেম"),
        ],
      },
    ],
  },

  // ---------- Arts only ----------
  {
    id: "history",
    name: "ইতিহাস",
    color: "var(--chart-5)",
    category: "arts",
    quota: 25,
    papers: [
      {
        id: "hist-1",
        name: "১ম পত্র",
        chapters: [
          ch("hist1-c1", "প্রাচীন বাংলার ইতিহাস"),
          ch("hist1-c2", "মধ্যযুগের বাংলা"),
          ch("hist1-c3", "মুঘল আমল"),
          ch("hist1-c4", "ব্রিটিশ শাসনামল"),
          ch("hist1-c5", "ভাষা আন্দোলন ও মুক্তিযুদ্ধ"),
        ],
      },
    ],
  },
  {
    id: "civics",
    name: "পৌরনীতি ও সুশাসন",
    color: "var(--chart-3)",
    category: "arts",
    quota: 25,
    papers: [
      {
        id: "civ-1",
        name: "১ম পত্র",
        chapters: [
          ch("civ1-c1", "পৌরনীতি ও সুশাসন পরিচিতি"),
          ch("civ1-c2", "নাগরিক ও নাগরিকতা"),
          ch("civ1-c3", "রাষ্ট্র ও সরকার"),
          ch("civ1-c4", "সংবিধান"),
          ch("civ1-c5", "নির্বাচন ও রাজনৈতিক দল"),
        ],
      },
    ],
  },
  {
    id: "economics",
    name: "অর্থনীতি",
    color: "var(--chart-4)",
    category: "arts",
    quota: 25,
    papers: [
      {
        id: "eco-1",
        name: "১ম পত্র",
        chapters: [
          ch("eco1-c1", "অর্থনীতি পরিচিতি"),
          ch("eco1-c2", "চাহিদা ও যোগান"),
          ch("eco1-c3", "উপযোগ ও ভোক্তার আচরণ"),
          ch("eco1-c4", "উৎপাদন"),
          ch("eco1-c5", "বাজার"),
        ],
      },
    ],
  },
  {
    id: "geography",
    name: "ভূগোল",
    color: "var(--chart-2)",
    category: "arts",
    quota: 25,
    papers: [
      {
        id: "geo-1",
        name: "১ম পত্র",
        chapters: [
          ch("geo1-c1", "ভূগোল ও পরিবেশ"),
          ch("geo1-c2", "পৃথিবীর গঠন"),
          ch("geo1-c3", "জলবায়ু"),
          ch("geo1-c4", "বাংলাদেশের ভূপ্রকৃতি"),
          ch("geo1-c5", "মানচিত্র পঠন"),
        ],
      },
    ],
  },
];

// ---------- helpers ----------
export function getSubjectsForGroup(group: string | null | undefined): Subject[] {
  const g = (group || "").toLowerCase();
  if (g === "science") return SUBJECTS.filter((s) => s.category === "science" || s.category === "common");
  if (g === "arts") return SUBJECTS.filter((s) => s.category === "arts" || s.category === "common");
  return SUBJECTS;
}

export function findSubject(id: string): Subject | undefined {
  return SUBJECTS.find((s) => s.id === id);
}

export function findPaper(subjectId: string, paperId: string): Paper | undefined {
  return findSubject(subjectId)?.papers.find((p) => p.id === paperId);
}

// Build the exam: pull questions across selected chapters until we hit quota.
// Round-robin across chapters so coverage is even.
export function buildExamQuestions(
  subjectId: string,
  paperId: string,
  chapterIds: string[],
): MCQ[] {
  const subject = findSubject(subjectId);
  const paper = findPaper(subjectId, paperId);
  if (!subject || !paper) return [];

  const quota = subject.quota;
  const chapters = paper.chapters.filter((c) => chapterIds.includes(c.id));
  if (chapters.length === 0) return [];

  // shuffle each chapter pool deterministically-ish (stable per session)
  const pools = chapters.map((c) => [...c.questions]);
  const out: MCQ[] = [];
  let round = 0;
  while (out.length < quota) {
    let added = false;
    for (const p of pools) {
      if (out.length >= quota) break;
      const q = p[round];
      if (q) {
        out.push(q);
        added = true;
      }
    }
    if (!added) break; // ran out across all chapters
    round++;
  }
  return out;
}

// Build an exam aggregating chapters from BOTH papers (when caller passes
// chapter ids that span ১ম + ২য় পত্র). Used by the new subject-first flow
// where users select chapters from any paper of a subject.
export function buildSubjectExamQuestions(
  subjectId: string,
  chapterIds: string[],
): MCQ[] {
  const subject = findSubject(subjectId);
  if (!subject) return [];
  const allChapters = subject.papers.flatMap((p) => p.chapters);
  const chapters = allChapters.filter((c) => chapterIds.includes(c.id));
  if (chapters.length === 0) return [];

  const pools = chapters.map((c) => [...c.questions]);
  const out: MCQ[] = [];
  let round = 0;
  while (out.length < subject.quota) {
    let added = false;
    for (const p of pools) {
      if (out.length >= subject.quota) break;
      const q = p[round];
      if (q) {
        out.push(q);
        added = true;
      }
    }
    if (!added) break;
    round++;
  }
  return out;
}
