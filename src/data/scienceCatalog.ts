// Hardcoded NCTB chapter catalog used by the Revision Syllabus builder.
// Science group + Bangla & English.
// Each chapter has an `index` (NCTB sequence) used as primary sort key.

export type ScienceSubjectId = "physics" | "chemistry" | "higher_math" | "biology" | "ict" | "bangla" | "english";

export type ScienceChapter = {
  id: string;            // unique key used in localStorage / DB rows
  index: number;         // NCTB chapter index
  name: string;          // bengali display name
};

export type SciencePaper = {
  id: string;            // e.g. "physics_p1"
  name: string;          // e.g. "১ম পত্র"
  chapters: ScienceChapter[];
};

export type ScienceSubject = {
  id: ScienceSubjectId;
  name: string;
  emoji: string;
  color: string;         // CSS color (var-friendly)
  papers: SciencePaper[];
};

const physics_p1: SciencePaper = {
  id: "physics_p1",
  name: "১ম পত্র",
  chapters: [
    { id: "phy_p1_c1", index: 1, name: "ভৌত জগৎ ও পরিমাপ" },
    { id: "phy_p1_c2", index: 2, name: "ভেক্টর" },
    { id: "phy_p1_c3", index: 3, name: "গতিবিদ্যা" },
    { id: "phy_p1_c4", index: 4, name: "নিউটনিয়ান বলবিদ্যা" },
    { id: "phy_p1_c5", index: 5, name: "কাজ, শক্তি ও ক্ষমতা" },
    { id: "phy_p1_c6", index: 6, name: "মহাকর্ষ ও অভিকর্ষ" },
    { id: "phy_p1_c7", index: 7, name: "পদার্থের গাঠনিক ধর্ম" },
    { id: "phy_p1_c8", index: 8, name: "পর্যাবৃত্তিক গতি" },
    { id: "phy_p1_c9", index: 9, name: "তরঙ্গ" },
    { id: "phy_p1_c10", index: 10, name: "আদর্শ গ্যাস ও গ্যাসের গতিতত্ত্ব" },
  ],
};

const physics_p2: SciencePaper = {
  id: "physics_p2",
  name: "২য় পত্র",
  chapters: [
    { id: "phy_p2_c1", index: 1, name: "তাপগতিবিদ্যা" },
    { id: "phy_p2_c2", index: 2, name: "স্থির তড়িৎ" },
    { id: "phy_p2_c3", index: 3, name: "চল তড়িৎ" },
    { id: "phy_p2_c4", index: 4, name: "তড়িৎ প্রবাহের চুম্বক ক্রিয়া ও চুম্বকত্ব" },
    { id: "phy_p2_c5", index: 5, name: "তড়িৎ চুম্বকীয় আবেশ ও পরিবর্তী প্রবাহ" },
    { id: "phy_p2_c6", index: 6, name: "জ্যামিতিক আলোকবিজ্ঞান" },
    { id: "phy_p2_c7", index: 7, name: "ভৌত আলোকবিজ্ঞান" },
    { id: "phy_p2_c8", index: 8, name: "আধুনিক পদার্থবিজ্ঞানের সূচনা" },
    { id: "phy_p2_c9", index: 9, name: "পরমাণুর মডেল ও নিউক্লিয়ার পদার্থবিজ্ঞান" },
    { id: "phy_p2_c10", index: 10, name: "সেমিকন্ডাক্টর ও ইলেকট্রনিক্স" },
    { id: "phy_p2_c11", index: 11, name: "জ্যোতির্বিজ্ঞান" },
  ],
};

const chemistry_p1: SciencePaper = {
  id: "chem_p1",
  name: "১ম পত্র",
  chapters: [
    { id: "chem_p1_c1", index: 1, name: "ল্যাবরেটরির নিরাপদ ব্যবহার" },
    { id: "chem_p1_c2", index: 2, name: "গুণগত রসায়ন" },
    { id: "chem_p1_c3", index: 3, name: "মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন" },
    { id: "chem_p1_c4", index: 4, name: "রাসায়নিক পরিবর্তন" },
    { id: "chem_p1_c5", index: 5, name: "কর্মমুখী রসায়ন" },
  ],
};

const chemistry_p2: SciencePaper = {
  id: "chem_p2",
  name: "২য় পত্র",
  chapters: [
    { id: "chem_p2_c1", index: 1, name: "পরিবেশ রসায়ন" },
    { id: "chem_p2_c2", index: 2, name: "জৈব রসায়ন" },
    { id: "chem_p2_c3", index: 3, name: "পরিমাণগত রসায়ন" },
    { id: "chem_p2_c4", index: 4, name: "তড়িৎ রসায়ন" },
    { id: "chem_p2_c5", index: 5, name: "অর্থনৈতিক রসায়ন" },
  ],
};

// Higher Math — strict NCTB Paper 1 sequence requested earlier.
const hmath_p1: SciencePaper = {
  id: "hmath_p1",
  name: "১ম পত্র",
  chapters: [
    { id: "hmath_p1_c1", index: 1, name: "ম্যাট্রিক্স ও নির্ণায়ক" },
    { id: "hmath_p1_c2", index: 2, name: "ভেক্টর" },
    { id: "hmath_p1_c3", index: 3, name: "সরলরেখা" },
    { id: "hmath_p1_c4", index: 4, name: "বৃত্ত" },
    { id: "hmath_p1_c5", index: 5, name: "বিন্যাস ও সমাবেশ" },
    { id: "hmath_p1_c6", index: 6, name: "ত্রিকোণমিতিক অনুপাত" },
    { id: "hmath_p1_c7", index: 7, name: "সংযুক্ত ও যৌগিক কোণের ত্রিকোণমিতিক অনুপাত" },
    { id: "hmath_p1_c8", index: 8, name: "ফাংশন ও ফাংশনের লেখচিত্র" },
    { id: "hmath_p1_c9", index: 9, name: "অন্তরীকরণ" },
    { id: "hmath_p1_c10", index: 10, name: "যোগজীকরণ" },
  ],
};

const hmath_p2: SciencePaper = {
  id: "hmath_p2",
  name: "২য় পত্র",
  chapters: [
    { id: "hmath_p2_c1", index: 1, name: "বাস্তব সংখ্যা ও অসমতা" },
    { id: "hmath_p2_c2", index: 2, name: "যোগাশ্রয়ী প্রোগ্রাম" },
    { id: "hmath_p2_c3", index: 3, name: "জটিল সংখ্যা" },
    { id: "hmath_p2_c4", index: 4, name: "বহুপদী ও বহুপদী সমীকরণ" },
    { id: "hmath_p2_c5", index: 5, name: "দ্বিপদী বিস্তৃতি" },
    { id: "hmath_p2_c6", index: 6, name: "কণিক" },
    { id: "hmath_p2_c7", index: 7, name: "বিপরীত ত্রিকোণমিতিক ফাংশন ও ত্রিকোণমিতিক সমীকরণ" },
    { id: "hmath_p2_c8", index: 8, name: "স্থিতিবিদ্যা" },
    { id: "hmath_p2_c9", index: 9, name: "সমতলে বস্তুকণার গতি" },
    { id: "hmath_p2_c10", index: 10, name: "বিস্তার পরিমাপ ও সম্ভাবনা" },
  ],
};

const biology_p1: SciencePaper = {
  id: "bio_p1",
  name: "১ম পত্র",
  chapters: [
    { id: "bio_p1_c1", index: 1, name: "কোষ ও এর গঠন" },
    { id: "bio_p1_c2", index: 2, name: "কোষ বিভাজন" },
    { id: "bio_p1_c3", index: 3, name: "কোষ রসায়ন" },
    { id: "bio_p1_c4", index: 4, name: "অণুজীব" },
    { id: "bio_p1_c5", index: 5, name: "শৈবাল ও ছত্রাক" },
    { id: "bio_p1_c6", index: 6, name: "ব্রায়োফাইটা ও টেরিডোফাইটা" },
    { id: "bio_p1_c7", index: 7, name: "নগ্নবীজী ও আবৃতবীজী উদ্ভিদ" },
    { id: "bio_p1_c8", index: 8, name: "টিস্যু ও টিস্যুতন্ত্র" },
    { id: "bio_p1_c9", index: 9, name: "উদ্ভিদ শারীরতত্ত্ব" },
    { id: "bio_p1_c10", index: 10, name: "উদ্ভিদ প্রজনন" },
    { id: "bio_p1_c11", index: 11, name: "জীবপ্রযুক্তি" },
    { id: "bio_p1_c12", index: 12, name: "জীবের পরিবেশ, বিস্তার ও সংরক্ষণ" },
  ],
};

const biology_p2: SciencePaper = {
  id: "bio_p2",
  name: "২য় পত্র",
  chapters: [
    { id: "bio_p2_c1", index: 1, name: "প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস" },
    { id: "bio_p2_c2", index: 2, name: "প্রাণীর পরিচিতি (হাইড্রা/ঘাসফড়িং/রুই)" },
    { id: "bio_p2_c3", index: 3, name: "মানব শারীরতত্ত্ব: পরিপাক ও শোষণ" },
    { id: "bio_p2_c4", index: 4, name: "মানব শারীরতত্ত্ব: রক্ত ও সংবহন" },
    { id: "bio_p2_c5", index: 5, name: "মানব শারীরতত্ত্ব: শ্বসন ও শ্বাসক্রিয়া" },
    { id: "bio_p2_c6", index: 6, name: "মানব শারীরতত্ত্ব: বর্জ্য ও নিষ্কাশন" },
    { id: "bio_p2_c7", index: 7, name: "মানব শারীরতত্ত্ব: চলন ও অঙ্গচালনা" },
    { id: "bio_p2_c8", index: 8, name: "মানব শারীরতত্ত্ব: সমন্বয় ও নিয়ন্ত্রণ" },
    { id: "bio_p2_c9", index: 9, name: "মানব জীবনের ধারাবাহিকতা" },
    { id: "bio_p2_c10", index: 10, name: "মানব দেহের প্রতিরক্ষা" },
    { id: "bio_p2_c11", index: 11, name: "জিনতত্ত্ব ও বিবর্তন" },
    { id: "bio_p2_c12", index: 12, name: "প্রাণীর আচরণ" },
  ],
};

const ict_only: SciencePaper = {
  id: "ict_main",
  name: "মূল পাঠ্যসূচি",
  chapters: [
    { id: "ict_c1", index: 1, name: "তথ্য ও যোগাযোগ প্রযুক্তি: বিশ্ব ও বাংলাদেশ" },
    { id: "ict_c2", index: 2, name: "কমিউনিকেশন সিস্টেম ও নেটওয়ার্কিং" },
    { id: "ict_c3", index: 3, name: "সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস" },
    { id: "ict_c4", index: 4, name: "ওয়েব ডিজাইন পরিচিতি ও HTML" },
    { id: "ict_c5", index: 5, name: "প্রোগ্রামিং ভাষা" },
    { id: "ict_c6", index: 6, name: "ডেটাবেজ ম্যানেজমেন্ট সিস্টেম" },
  ],
};

const bangla_p1: SciencePaper = {
  id: "bangla_p1",
  name: "১ম পত্র",
  chapters: [
    // গদ্য / গল্প ও প্রবন্ধ (HSC 2026 NCTB — 12 items)
    { id: "bn_p1_g1", index: 1, name: "গদ্য: অপরিচিতা — রবীন্দ্রনাথ ঠাকুর" },
    { id: "bn_p1_g2", index: 2, name: "গদ্য: বিলাসী — শরৎচন্দ্র চট্টোপাধ্যায়" },
    { id: "bn_p1_g3", index: 3, name: "গদ্য: আমার পথ — কাজী নজরুল ইসলাম" },
    { id: "bn_p1_g4", index: 4, name: "গদ্য: মানব-কল্যাণ — আবুল ফজল" },
    { id: "bn_p1_g5", index: 5, name: "গদ্য: বায়ান্নর দিনগুলো — শেখ মুজিবুর রহমান" },
    { id: "bn_p1_g6", index: 6, name: "গদ্য: রেনকোট — আখতারুজ্জামান ইলিয়াস" },
    { id: "bn_p1_g7", index: 7, name: "গদ্য: মহাজাগতিক কিউরেটর — মুহম্মদ জাফর ইকবাল" },
    { id: "bn_p1_g8", index: 8, name: "গদ্য: নেকলেস — গি দ্য মোপাসাঁ" },
    { id: "bn_p1_g9", index: 9, name: "গদ্য: বাঙ্গালাহ্‌ নব্য লেখকদিগের প্রতি নিবেদন — বঙ্কিমচন্দ্র চট্টোপাধ্যায়" },
    { id: "bn_p1_g10", index: 10, name: "গদ্য: অর্ধাঙ্গী — রোকেয়া সাখাওয়াত হোসেন" },
    { id: "bn_p1_g11", index: 11, name: "গদ্য: জীবন ও বৃক্ষ — মোতাহের হোসেন চৌধুরী" },
    { id: "bn_p1_g12", index: 12, name: "গদ্য: গন্তব্য কাবুল — সৈয়দ মুজতবা আলী" },
    // পদ্য / কবিতা (HSC 2026 NCTB — 12 items)
    { id: "bn_p1_p1", index: 13, name: "পদ্য: সোনার তরী — রবীন্দ্রনাথ ঠাকুর" },
    { id: "bn_p1_p2", index: 14, name: "পদ্য: বিদ্রোহী — কাজী নজরুল ইসলাম" },
    { id: "bn_p1_p3", index: 15, name: "পদ্য: তাহারেই পড়ে মনে — সুফিয়া কামাল" },
    { id: "bn_p1_p4", index: 16, name: "পদ্য: ১৮ বছর বয়স — সুকান্ত ভট্টাচার্য" },
    { id: "bn_p1_p5", index: 17, name: "পদ্য: ফেব্রুয়ারি ১৯৬৯ — শামসুর রাহমান" },
    { id: "bn_p1_p6", index: 18, name: "পদ্য: নূরলদীনের কথা মনে পড়ে যায় — সৈয়দ শামসুল হক" },
    { id: "bn_p1_p7", index: 19, name: "পদ্য: বিভীষণের প্রতি মেঘনাদ — মাইকেল মধুসূদন দত্ত" },
    { id: "bn_p1_p8", index: 20, name: "পদ্য: পদ্মা — ফররুখ আহমদ" },
    { id: "bn_p1_p9", index: 21, name: "পদ্য: প্রতিদান — জসীমউদ্‌দীন" },
    { id: "bn_p1_p10", index: 22, name: "পদ্য: রানার — সুকান্ত ভট্টাচার্য" },
    { id: "bn_p1_p11", index: 23, name: "পদ্য: আমি কিংবদন্তির কথা বলছি — আবু জাফর ওবায়দুল্লাহ" },
    { id: "bn_p1_p12", index: 24, name: "পদ্য: রক্তে আমার অনাদি অস্থি — দিলওয়ার" },
    // সহপাঠ (Co-text)
    { id: "bn_p1_u1", index: 25, name: "উপন্যাস: লালসালু — সৈয়দ ওয়ালীউল্লাহ্‌" },
    { id: "bn_p1_n1", index: 26, name: "নাটক: সিরাজউদ্দৌলা — সিকান্দার আবু জাফর" },
  ],
};

const bangla_p2: SciencePaper = {
  id: "bangla_p2",
  name: "২য় পত্র",
  chapters: [
    { id: "bn_p2_c1", index: 1, name: "বাংলা ব্যাকরণ" },
    { id: "bn_p2_c2", index: 2, name: "নির্মিতি / রচনা" },
    { id: "bn_p2_c3", index: 3, name: "ভাব-সম্প্রসারণ ও সারাংশ" },
    { id: "bn_p2_c4", index: 4, name: "পত্রলিখন ও দরখাস্ত" },
  ],
};

const english_p1: SciencePaper = {
  id: "english_p1",
  name: "1st Paper",
  chapters: [
    { id: "en_p1_c1", index: 1, name: "Seen Comprehension" },
    { id: "en_p1_c2", index: 2, name: "Vocabulary & Cloze Test" },
    { id: "en_p1_c3", index: 3, name: "Guided/Free Writing" },
    { id: "en_p1_c4", index: 4, name: "Summary Writing" },
  ],
};

const english_p2: SciencePaper = {
  id: "english_p2",
  name: "2nd Paper",
  chapters: [
    { id: "en_p2_c1", index: 1, name: "Grammar (Articles, Prepositions, etc.)" },
    { id: "en_p2_c2", index: 2, name: "Narration & Transformation" },
    { id: "en_p2_c3", index: 3, name: "Composition & Paragraph" },
    { id: "en_p2_c4", index: 4, name: "Letter & Application Writing" },
  ],
};

export const SCIENCE_SUBJECTS: ScienceSubject[] = [
  {
    id: "bangla",
    name: "বাংলা",
    emoji: "📖",
    color: "var(--chart-1)",
    papers: [bangla_p1, bangla_p2],
  },
  {
    id: "english",
    name: "English",
    emoji: "🔤",
    color: "var(--chart-2)",
    papers: [english_p1, english_p2],
  },
  {
    id: "physics",
    name: "পদার্থবিজ্ঞান",
    emoji: "⚛️",
    color: "var(--chart-3)",
    papers: [physics_p1, physics_p2],
  },
  {
    id: "chemistry",
    name: "রসায়ন",
    emoji: "🧪",
    color: "var(--chart-4)",
    papers: [chemistry_p1, chemistry_p2],
  },
  {
    id: "higher_math",
    name: "উচ্চতর গণিত",
    emoji: "📐",
    color: "var(--chart-5)",
    papers: [hmath_p1, hmath_p2],
  },
  {
    id: "biology",
    name: "জীববিজ্ঞান",
    emoji: "🧬",
    color: "var(--chart-1)",
    papers: [biology_p1, biology_p2],
  },
  {
    id: "ict",
    name: "তথ্য ও যোগাযোগ প্রযুক্তি",
    emoji: "💻",
    color: "var(--chart-2)",
    papers: [ict_only],
  },
];

// Subjects considered "Science" for the 1.5x time bias in routine generation.
export const SCIENCE_SUBJECT_IDS: ScienceSubjectId[] = [
  "physics",
  "chemistry",
  "higher_math",
  "biology",
  "ict",
  "bangla",
  "english",
];

export function getSubjectById(id: string): ScienceSubject | undefined {
  return SCIENCE_SUBJECTS.find((s) => s.id === id);
}

export function getChapterMeta(chapterId: string): {
  subject: ScienceSubject;
  paper: SciencePaper;
  chapter: ScienceChapter;
} | undefined {
  for (const subject of SCIENCE_SUBJECTS) {
    for (const paper of subject.papers) {
      const ch = paper.chapters.find((c) => c.id === chapterId);
      if (ch) return { subject, paper, chapter: ch };
    }
  }
  return undefined;
}
