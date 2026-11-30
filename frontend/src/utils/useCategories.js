import { useEffect, useState } from "react";
import { getCategories } from "../services/categories";
export default function useCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  function reload() {
    setLoading(true);
    setError("");
    setVersion(value => value + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    getCategories({ signal: controller.signal }).then(data => {
      if (!Array.isArray(data) || data.some(item => typeof item?.name !== "string")) throw new Error("Risposta categorie non valida.");
      if (!controller.signal.aborted) setCategories(data);
    }).catch(err => {
      if (!controller.signal.aborted) { setCategories([]); setError(err.message); }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [version]);
  return { categories, loading, error, reload };
}
