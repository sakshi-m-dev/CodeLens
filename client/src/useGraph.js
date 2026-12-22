import { useCallback, useEffect, useRef, useState } from 'react';
import { buildModel } from './graphModel.js';

// Loads the import graph for a repo, but only when load() is called
export function useGraph(repo) {
  const key = repo ? `${repo.owner}/${repo.repo}` : null;
  const [state, setState] = useState({ key: null, status: 'idle' });

  // If the user has moved on to another repo, ignore answers for the old one
  const latestKey = useRef(key);
  useEffect(() => {
    latestKey.current = key;
  }, [key]);

  const load = useCallback(async () => {
    if (!key) return;
    setState({ key, status: 'loading' });
    try {
      const res = await fetch(`/api/graph?url=${encodeURIComponent(key)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not reach the server.');
      if (latestKey.current === key) {
        setState({ key, status: 'ready', data, model: buildModel(data.files) });
      }
    } catch (err) {
      if (latestKey.current === key) setState({ key, status: 'error', error: err.message });
    }
  }, [key]);

  const current = state.key === key ? state : { status: 'idle' };
  return { ...current, load };
}
