import { useEffect, useState } from 'react';
import { listApplications } from '../api/applications.api.js';
import getErrorMessage from '../utils/getErrorMessage.js';

/**
 * Fetches a page of applications and re-fetches whenever `params` change.
 * `loading` is derived (the stored result belongs to an older request), which also means a
 * slow earlier response can never overwrite a newer one.
 * @param {object} params Query params: search, status, jobType, sort, page, limit
 * @returns {{ items: object[], meta: object|null, loading: boolean, error: string|null, refetch: () => void }}
 */
export default function useApplications(params) {
  const paramsKey = JSON.stringify(params); // stable across renders, unlike the object itself
  const [reloads, setReloads] = useState(0);
  const requestKey = `${paramsKey}#${reloads}`;
  const [result, setResult] = useState({ key: null, items: [], meta: null, error: null });

  useEffect(() => {
    let active = true;
    listApplications(JSON.parse(paramsKey))
      .then((res) => {
        if (active) setResult({ key: requestKey, items: res.data, meta: res.meta, error: null });
      })
      .catch((err) => {
        if (active) {
          setResult({ key: requestKey, items: [], meta: null, error: getErrorMessage(err) });
        }
      });
    return () => {
      active = false;
    };
  }, [paramsKey, requestKey]);

  return {
    items: result.items,
    meta: result.meta,
    loading: result.key !== requestKey,
    error: result.key === requestKey ? result.error : null,
    refetch: () => setReloads((n) => n + 1),
  };
}
