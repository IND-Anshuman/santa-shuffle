import { useCallback, useState } from 'react';
import { explain } from './api';
import { useToast } from '../components/Toast';

/**
 * Runs an async action, tracks that it's running, and turns any failure into a
 * sentence a person can act on (shown as a toast unless the caller handles it).
 * Resolves to the result, or undefined if it failed.
 */
export function useAttempt() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, opts: { quiet?: boolean } = {}): Promise<T | undefined> => {
      setBusy(true);
      setError('');
      try {
        return await fn();
      } catch (e) {
        const msg = explain(e);
        setError(msg);
        if (!opts.quiet) toast(msg);
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  return { run, busy, error };
}
