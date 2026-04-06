import { useState, useEffect, useCallback } from 'react';
import { rpc } from '../lib/rpc-client';

interface UseRpcOptions {
  autoFetch?: boolean;
}

export function useRpc<T>(method: string, params?: Record<string, unknown>, options: UseRpcOptions = {}) {
  const { autoFetch = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(autoFetch);

  const execute = useCallback(async (overrideParams?: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await rpc<T>(method, overrideParams ?? params);
      setData(result);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [method, JSON.stringify(params)]);

  useEffect(() => {
    if (autoFetch) {
      execute();
    }
  }, [execute, autoFetch]);

  return { data, error, loading, execute, setData };
}

export function useRpcMutation<T>(method: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(async (params: Record<string, unknown>): Promise<T> => {
    setLoading(true);
    setError(null);
    try {
      const result = await rpc<T>(method, params);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [method]);

  return { execute, loading, error };
}
