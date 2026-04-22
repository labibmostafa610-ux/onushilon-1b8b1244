-- Seed a baseline set of chapters per subject so the syllabus page has data.
-- Safe to re-run: skip rows whose (subject_id, chapter_name) pair already exists.
INSERT INTO public.chapters (subject_id, chapter_name, sort_order)
SELECT v.subject_id, v.chapter_name, v.sort_order
FROM (VALUES
  ('physics',     'ভৌত জগৎ ও পরিমাপ', 1),
  ('physics',     'ভেক্টর', 2),
  ('physics',     'গতিবিদ্যা', 3),
  ('physics',     'নিউটনীয় বলবিদ্যা', 4),
  ('physics',     'কাজ, শক্তি ও ক্ষমতা', 5),
  ('physics',     'মহাকর্ষ ও অভিকর্ষ', 6),
  ('chemistry',   'রাসায়নিক পরিবর্তন', 1),
  ('chemistry',   'গুণগত রসায়ন', 2),
  ('chemistry',   'মৌলের পর্যায়বৃত্ত ধর্ম', 3),
  ('chemistry',   'রাসায়নিক বন্ধন', 4),
  ('chemistry',   'পরিমাণগত রসায়ন', 5),
  ('math',        'ম্যাট্রিক্স ও নির্ণায়ক', 1),
  ('math',        'ভেক্টর', 2),
  ('math',        'সরলরেখা', 3),
  ('math',        'বৃত্ত', 4),
  ('math',        'বিন্যাস ও সমাবেশ', 5),
  ('higher_math', 'জটিল সংখ্যা', 1),
  ('higher_math', 'বহুপদী ও সমীকরণ', 2),
  ('higher_math', 'অন্তরীকরণ', 3),
  ('higher_math', 'যোগজীকরণ', 4),
  ('biology',     'কোষ ও এর গঠন', 1),
  ('biology',     'কোষ বিভাজন', 2),
  ('biology',     'অণুজীব', 3),
  ('biology',     'শৈবাল ও ছত্রাক', 4),
  ('biology',     'মানব শারীরতত্ত্ব', 5),
  ('ict',         'তথ্য ও যোগাযোগ প্রযুক্তি', 1),
  ('ict',         'কমিউনিকেশন সিস্টেম', 2),
  ('ict',         'সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস', 3),
  ('ict',         'ওয়েব ডিজাইন পরিচিতি', 4),
  ('ict',         'প্রোগ্রামিং ভাষা', 5),
  ('english',     'Grammar Basics', 1),
  ('english',     'Reading Comprehension', 2),
  ('english',     'Writing Skills', 3),
  ('bangla',      'গদ্য', 1),
  ('bangla',      'পদ্য', 2),
  ('bangla',      'ব্যাকরণ', 3)
) AS v(subject_id, chapter_name, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.chapters c
  WHERE c.subject_id = v.subject_id AND c.chapter_name = v.chapter_name
);