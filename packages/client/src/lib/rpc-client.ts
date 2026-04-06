import type { JsonRpcRequest, JsonRpcResponse } from '@finanzas/shared';

let requestId = 0;

function getToken(): string | null {
  return localStorage.getItem('finanzas_token');
}

export function setToken(token: string): void {
  localStorage.setItem('finanzas_token', token);
}

export function clearToken(): void {
  localStorage.removeItem('finanzas_token');
}

export async function rpc<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> {
  const id = ++requestId;
  const request: JsonRpcRequest = { jsonrpc: '2.0', method, params, id };

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch('/rpc', {
    method: 'POST',
    headers,
    body: JSON.stringify(request),
  });

  const data: JsonRpcResponse<T> = await response.json();

  if (data.error) {
    if (data.error.code === -32001) {
      clearToken();
      window.location.href = '/login';
    }
    throw new RpcClientError(data.error.code, data.error.message, data.error.data);
  }

  return data.result as T;
}

export async function rpcBatch(requests: { method: string; params?: Record<string, unknown> }[]): Promise<unknown[]> {
  const batch: JsonRpcRequest[] = requests.map((r) => ({
    jsonrpc: '2.0',
    method: r.method,
    params: r.params,
    id: ++requestId,
  }));

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch('/rpc', {
    method: 'POST',
    headers,
    body: JSON.stringify(batch),
  });

  const data: JsonRpcResponse[] = await response.json();
  return data.map((d) => {
    if (d.error) throw new RpcClientError(d.error.code, d.error.message, d.error.data);
    return d.result;
  });
}

export class RpcClientError extends Error {
  constructor(public code: number, message: string, public data?: unknown) {
    super(message);
    this.name = 'RpcClientError';
  }
}
