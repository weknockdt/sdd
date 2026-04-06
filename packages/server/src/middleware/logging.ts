import { RpcMiddleware } from '../rpc/engine';

export const loggingMiddleware: RpcMiddleware = async (method, params, ctx, next) => {
  const start = Date.now();
  const user = ctx.userName || 'anonymous';

  try {
    const result = await next();
    const duration = Date.now() - start;
    console.log(`[RPC] ${method} by ${user} - ${duration}ms - OK`);
    return result;
  } catch (err) {
    const duration = Date.now() - start;
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`[RPC] ${method} by ${user} - ${duration}ms - ERROR: ${message}`);
    throw err;
  }
};
