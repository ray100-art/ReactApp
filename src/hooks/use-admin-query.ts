import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

// Loads admin data each time the screen comes into view (so numbers are fresh
// after acting on another screen). While refreshing, the last result stays on
// screen instead of flashing a spinner. Pass a stable useCallback loader; when
// the loader changes (e.g. a new filter), its first load shows the spinner.
export function useAdminQuery<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; source?: () => Promise<T>; error: string; loading: boolean }>({
    error: '',
    loading: true,
  });
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: '' }));
    load()
      .then((data) => {
        if (active) setState({ data, source: load, error: '', loading: false });
      })
      .catch((error: unknown) => {
        if (active) {
          setState((current) => ({
            ...current,
            loading: false,
            error: error instanceof Error ? error.message : 'Could not load this. Check your connection and try again.',
          }));
        }
      });
    return () => {
      active = false;
    };
    // The counter restarts the request when reload() is called.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, attempt]));

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const current = state.source === load ? state.data : undefined;

  return {
    data: current,
    error: state.error,
    isLoading: state.loading && current === undefined,
    isRefreshing: state.loading && current !== undefined,
    reload,
  };
}
