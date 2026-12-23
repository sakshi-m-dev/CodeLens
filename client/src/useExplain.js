import { useCallback, useEffect, useRef, useState } from 'react';

// Requests and caches AI explanations per "owner/repo:path"
export function useExplain(repo, file) {
  const repoKey = repo ? `${repo.owner}/${repo.repo}` : null;
  const key = repoKey && file ? `${repoKey}:${file.path}` : null;
  const [state, setState] = useState({ key: null, status: 'idle' });
  const cacheRef = useRef(new Map());

  // If the user has moved on to another file or repo, ignore answers for the old one
  const latestKey = useRef(key);
  useEffect(() => {
    latestKey.current = key;
  }, [key]);

  const explain = useCallback(
    async (targetFile, imports = [], importedBy = []) => {
      if (!repo || !targetFile) return;
      const reqRepoKey = `${repo.owner}/${repo.repo}`;
      const reqKey = `${reqRepoKey}:${targetFile.path}`;

      const saved = cacheRef.current.get(reqKey);
      if (saved) {
        if (latestKey.current === reqKey) setState({ key: reqKey, ...saved });
        return;
      }

      setState({ key: reqKey, status: 'loading' });
      try {
        const res = await fetch('/api/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: reqRepoKey,
            branch: repo.branch,
            path: targetFile.path,
            imports,
            importedBy,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not reach the server.');
        if (latestKey.current === reqKey) {
          const entry = { status: 'ready', explanation: data.explanation, cached: data.cached };
          cacheRef.current.set(reqKey, entry);
          setState({ key: reqKey, ...entry });
        }
      } catch (err) {
        if (latestKey.current === reqKey) {
          setState({ key: reqKey, status: 'error', error: err.message });
        }
      }
    },
    [repo],
  );

  const cached = key ? cacheRef.current.get(key) : undefined;
  const current = cached ?? (state.key === key ? state : { status: 'idle' });
  return { ...current, explain };
}
