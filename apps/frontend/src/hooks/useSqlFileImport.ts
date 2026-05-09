import { useCallback, useState } from "react";
import { validateSqlFile } from "../lib/validation/sqlFile";

export type PendingSqlImport = {
  text: string;
  fileName: string;
  byteLength: number;
};

export function useSqlFileImport() {
  const [pending, setPending] = useState<PendingSqlImport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFile = useCallback(async (file: File) => {
    const validation = validateSqlFile(file);
    if (!validation.ok) {
      setError(validation.message);
      setPending(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const text = await file.text();
      setPending({
        text,
        fileName: file.name,
        byteLength: file.size
      });
    } catch {
      setError("Não foi possível ler o ficheiro.");
      setPending(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setPending(null);
    setError(null);
    setLoading(false);
  }, []);

  return { pending, loading, error, loadFile, reset };
}
