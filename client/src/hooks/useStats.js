import { useEffect, useState } from 'react';
import { getStats } from '../api/applications.api.js';
import getErrorMessage from '../utils/getErrorMessage.js';

/**
 * Loads the dashboard stats (counts per status, response rate, recent applications).
 * @returns {{ stats: object|null, loading: boolean, error: string|null, refetch: () => void }}
 */
export default function useStats() {
  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState({ key: null, stats: null, error: null });

  useEffect(() => {
    let active = true;
    getStats()
      .then((stats) => active && setResult({ key: reloads, stats, error: null }))
      .catch((err) => {
        if (active) setResult({ key: reloads, stats: null, error: getErrorMessage(err) });
      });
    return () => {
      active = false;
    };
  }, [reloads]);

  const loading = result.key !== reloads;
  return {
    stats: loading ? null : result.stats,
    loading,
    error: loading ? null : result.error,
    refetch: () => setReloads((n) => n + 1),
  };
}
