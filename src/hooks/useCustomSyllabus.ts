import { useEffect, useState, useCallback } from "react";
import { loadCustomSyllabus, type CustomSubject } from "@/lib/customSyllabus";

export function useCustomSyllabus() {
  const [data, setData] = useState<CustomSubject[]>(() => loadCustomSyllabus());

  const refresh = useCallback(() => setData(loadCustomSyllabus()), []);

  useEffect(() => {
    const onChange = () => refresh();
    window.addEventListener("customSyllabus:changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("customSyllabus:changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [refresh]);

  return { data, refresh };
}
