import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A2 Question 6: loads data from the server.
 *
 *   const { data, loading, error, refetch } = useApi(menuApi.list, []);
 *
 * @param {() => Promise<any>} fetcher  async function that calls the API
 * @param {any[]} deps                  re-fetch when these change (like useEffect)
 * @param {{ immediate?: boolean, initialData?: any }} options
 * @returns {{ data, loading, error, refetch, setData }}
 */
export default function useApi(fetcher, deps = [], { immediate = true, initialData = null } = {}) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0); // ignores answers from older, slower requests
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  // refetch({ silent: true }) refreshes without showing the full-screen spinner
  // (used for pull to refresh and polling).
  const refetch = useCallback(async ({ silent = false } = {}) => {
    const requestId = ++requestIdRef.current;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      if (mountedRef.current && requestId === requestIdRef.current) setData(result);
      return result;
    } catch (err) {
      if (mountedRef.current && requestId === requestIdRef.current) setError(err.message || 'Something went wrong');
      return undefined;
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (immediate) refetch();
    return () => {
      mountedRef.current = false; // no state updates after the screen unmounts
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return { data, loading, error, refetch, setData };
}
