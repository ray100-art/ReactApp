import { useCallback, useEffect, useState } from 'react';

type QueryState<T> = {
  data: T | undefined;
  isLoading: boolean;
  error: string;
  retry: () => void;
};

// Runs an async function (like getProducts) and tracks loading / error / data.
//
//   const { data, isLoading, error, retry } = useQuery(() => getProduct(id), [id]);
//
// `deps` works like useEffect's list: when any value in it changes, it fetches again.
export function useQuery<T>(load: () => Promise<T>, deps: unknown[]): QueryState<T> {
  const [data, setData] = useState<T>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false; // ignore answers that arrive after the screen moved on

    load()
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError('');
        }
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load this. Check your connection and try again.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const retry = useCallback(() => {
    setIsLoading(true);
    setError('');
    setAttempt((n) => n + 1);
  }, []);

  return { data, isLoading, error, retry };
}
