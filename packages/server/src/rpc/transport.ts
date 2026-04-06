import { Request, Response, Router } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { rpcEngine, RpcContext } from './engine';
import { verifyToken } from '../middleware/auth';

// HTTP Transport for JSON-RPC 2.0
export function createHttpTransport(): Router {
  const router = Router();

  router.post('/rpc', async (req: Request, res: Response) => {
    const ctx = extractContext(req);

    try {
      const body = req.body;
      if (!body) {
        res.status(400).json({
          jsonrpc: '2.0',
          error: { code: -32700, message: 'Parse error' },
          id: null,
        });
        return;
      }

      const result = await rpcEngine.handleRequest(body, ctx);
      res.json(result);
    } catch {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal server error' },
        id: null,
      });
    }
  });

  // Discovery endpoint
  router.get('/rpc/methods', (_req: Request, res: Response) => {
    res.json({ methods: rpcEngine.listMethods() });
  });

  return router;
}

// WebSocket Transport for JSON-RPC 2.0 (real-time subscriptions)
export function createWsTransport(wss: WebSocketServer): void {
  wss.on('connection', (ws: WebSocket, req) => {
    const ctx: RpcContext = { ip: req.socket.remoteAddress };

    ws.on('message', async (data) => {
      try {
        const parsed = JSON.parse(data.toString());

        // Handle auth message
        if (parsed.method === 'auth.token') {
          const tokenData = verifyToken(parsed.params?.token as string);
          if (tokenData) {
            ctx.userId = tokenData.userId;
            ctx.userName = tokenData.userName;
            ctx.role = tokenData.role;
            ws.send(JSON.stringify({ jsonrpc: '2.0', result: { authenticated: true }, id: parsed.id }));
          } else {
            ws.send(JSON.stringify({ jsonrpc: '2.0', error: { code: -32001, message: 'Invalid token' }, id: parsed.id }));
          }
          return;
        }

        const result = await rpcEngine.handleRequest(parsed, ctx);
        ws.send(JSON.stringify(result));
      } catch {
        ws.send(JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32700, message: 'Parse error' },
          id: null,
        }));
      }
    });
  });
}

function extractContext(req: Request): RpcContext {
  const ctx: RpcContext = { ip: req.ip };
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const tokenData = verifyToken(token);
    if (tokenData) {
      ctx.userId = tokenData.userId;
      ctx.userName = tokenData.userName;
      ctx.role = tokenData.role;
    }
  }

  return ctx;
}
