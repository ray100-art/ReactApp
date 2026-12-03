import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

// Pass a stable useCallback loader, including the account ID in its dependencies.
export function useFocusedQuery<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError('');
    setData(undefined);
    load().then(value => { if (active) setData(value); })
      .catch(() => { if (active) setError('Could not load your orders. Check your connection and try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // The counter intentionally restarts the request when Retry is tapped.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, attempt]));
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { data, isLoading, error, retry };
}
