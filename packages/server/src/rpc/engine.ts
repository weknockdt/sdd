import { JsonRpcRequest, JsonRpcResponse, JsonRpcError, RPC_ERRORS } from '@finanzas/shared';

export type RpcContext = {
  userId?: string;
  userName?: string;
  role?: string;
  ip?: string;
};

export type RpcHandler = (params: Record<string, unknown>, ctx: RpcContext) => Promise<unknown>;

export type RpcMiddleware = (
  method: string,
  params: Record<string, unknown>,
  ctx: RpcContext,
  next: () => Promise<unknown>
) => Promise<unknown>;

class JsonRpcEngine {
  private handlers = new Map<string, RpcHandler>();
  private middlewares: RpcMiddleware[] = [];

  register(method: string, handler: RpcHandler): void {
    this.handlers.set(method, handler);
  }

  registerModule(namespace: string, methods: Record<string, RpcHandler>): void {
    for (const [name, handler] of Object.entries(methods)) {
      this.handlers.set(`${namespace}.${name}`, handler);
    }
  }

  use(middleware: RpcMiddleware): void {
    this.middlewares.push(middleware);
  }

  listMethods(): string[] {
    return Array.from(this.handlers.keys()).sort();
  }

  async handleRequest(request: unknown, ctx: RpcContext): Promise<JsonRpcResponse | JsonRpcResponse[]> {
    if (Array.isArray(request)) {
      if (request.length === 0) {
        return this.createError(null, RPC_ERRORS.INVALID_REQUEST, 'Empty batch request');
      }
      const results = await Promise.all(request.map(req => this.processOne(req, ctx)));
      return results.filter((r): r is JsonRpcResponse => r !== null);
    }
    const result = await this.processOne(request, ctx);
    return result ?? this.createError(null, RPC_ERRORS.INTERNAL_ERROR, 'No response');
  }

  private async processOne(raw: unknown, ctx: RpcContext): Promise<JsonRpcResponse | null> {
    if (!raw || typeof raw !== 'object') {
      return this.createError(null, RPC_ERRORS.INVALID_REQUEST, 'Invalid request object');
    }

    const req = raw as Partial<JsonRpcRequest>;

    if (req.jsonrpc !== '2.0') {
      return this.createError(req.id ?? null, RPC_ERRORS.INVALID_REQUEST, 'Invalid JSON-RPC version');
    }

    if (!req.method || typeof req.method !== 'string') {
      return this.createError(req.id ?? null, RPC_ERRORS.INVALID_REQUEST, 'Missing or invalid method');
    }

    // Notification (no id) - process but don't return response
    const isNotification = req.id === undefined;

    const handler = this.handlers.get(req.method);
    if (!handler) {
      if (isNotification) return null;
      return this.createError(req.id!, RPC_ERRORS.METHOD_NOT_FOUND, `Method '${req.method}' not found`);
    }

    const params = (req.params as Record<string, unknown>) ?? {};

    try {
      const executeHandler = async () => handler(params, ctx);

      // Build middleware chain
      let chain = executeHandler;
      for (let i = this.middlewares.length - 1; i >= 0; i--) {
        const mw = this.middlewares[i];
        const next = chain;
        chain = () => mw(req.method!, params, ctx, next);
      }

      const result = await chain();

      if (isNotification) return null;
      return { jsonrpc: '2.0', result, id: req.id! };
    } catch (err) {
      if (isNotification) return null;

      if (err instanceof RpcError) {
        return this.createError(req.id!, err.code, err.message, err.data);
      }

      const message = err instanceof Error ? err.message : 'Internal error';
      return this.createError(req.id!, RPC_ERRORS.INTERNAL_ERROR, message);
    }
  }

  private createError(id: string | number | null, code: number, message: string, data?: unknown): JsonRpcResponse {
    const error: JsonRpcError = { code, message };
    if (data !== undefined) error.data = data;
    return { jsonrpc: '2.0', error, id };
  }
}

export class RpcError extends Error {
  constructor(
    public code: number,
    message: string,
    public data?: unknown
  ) {
    super(message);
    this.name = 'RpcError';
  }

  static unauthorized(message = 'Unauthorized'): RpcError {
    return new RpcError(RPC_ERRORS.UNAUTHORIZED, message);
  }

  static forbidden(message = 'Forbidden'): RpcError {
    return new RpcError(RPC_ERRORS.FORBIDDEN, message);
  }

  static notFound(message = 'Not found'): RpcError {
    return new RpcError(RPC_ERRORS.NOT_FOUND, message);
  }

  static validation(message: string, data?: unknown): RpcError {
    return new RpcError(RPC_ERRORS.VALIDATION_ERROR, message, data);
  }

  static invalidParams(message: string): RpcError {
    return new RpcError(RPC_ERRORS.INVALID_PARAMS, message);
  }
}

export const rpcEngine = new JsonRpcEngine();
