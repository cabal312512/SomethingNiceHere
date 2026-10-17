import { useEffect, useState } from 'react';
import { request, explain } from './api';

export function useData<T>(
  path: string | null,
  revision = 0,
  keepPrevious = false,
) {
  const [state, setState] = useState<{
    data?: T;
    error?: string;
    loading: boolean;
  }>({ loading: true });
  useEffect(() => {
    if (!path) {
      setState({ loading: false });
      return;
    }
    const controller = new AbortController();
    setState((previous) => ({
      data: keepPrevious ? previous.data : undefined,
      loading: true,
    }));
    request<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState((previous) => ({
            data: keepPrevious ? previous.data : undefined,
            error: explain(error),
            loading: false,
          }));
      });
    return () => controller.abort();
  }, [path, revision, keepPrevious]);
  return state;
}
