import { useEffect, useState, useCallback } from "react";
import {
  loadCustomExams,
  flattenSubjects,
  type CustomExam,
  type CustomSubject,
} from "@/lib/customSyllabus";

export function useCustomSyllabus() {
  const [exams, setExams] = useState<CustomExam[]>(() => loadCustomExams());

  const refresh = useCallback(() => setExams(loadCustomExams()), []);

  useEffect(() => {
    const onChange = () => refresh();
    window.addEventListener("customSyllabus:changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("customSyllabus:changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [refresh]);

  // Backwards-compat: `data` returns flattened subject list (used by routine page).
  const data: CustomSubject[] = flattenSubjects(exams);

  return { exams, data, refresh };
}
