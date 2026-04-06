import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';

import { rpcEngine } from './rpc/engine';
import { createHttpTransport, createWsTransport } from './rpc/transport';
import { authMiddleware } from './middleware/auth';
import { loggingMiddleware } from './middleware/logging';
import { connectDatabase } from './database/client';

// Module imports
import { authMethods } from './modules/auth';
import { orderMethods } from './modules/orders';
import { invoiceMethods } from './modules/invoices';
import { paymentMethods } from './modules/payments';
import { adjustmentMethods } from './modules/adjustments';
import { dashboardMethods } from './modules/dashboard';
import { establishmentMethods } from './modules/establishments';
import { consortiumMethods } from './modules/consortium';
import { deliveryZoneMethods } from './modules/delivery-zones';
import { businessKindMethods } from './modules/business-kind';
import { userMethods } from './modules/users';
import { userGroupMethods } from './modules/user-groups';
import { reportMethods } from './modules/reports';
import { aiMethods } from './modules/ai';

async function main() {
  // Register middlewares
  rpcEngine.use(loggingMiddleware);
  rpcEngine.use(authMiddleware);

  // Register all JSON-RPC 2.0 method namespaces
  rpcEngine.registerModule('auth', authMethods);
  rpcEngine.registerModule('orders', orderMethods);
  rpcEngine.registerModule('invoices', invoiceMethods);
  rpcEngine.registerModule('payments', paymentMethods);
  rpcEngine.registerModule('adjustments', adjustmentMethods);
  rpcEngine.registerModule('dashboard', dashboardMethods);
  rpcEngine.registerModule('establishments', establishmentMethods);
  rpcEngine.registerModule('consortium', consortiumMethods);
  rpcEngine.registerModule('deliveryZones', deliveryZoneMethods);
  rpcEngine.registerModule('businessKind', businessKindMethods);
  rpcEngine.registerModule('users', userMethods);
  rpcEngine.registerModule('userGroups', userGroupMethods);
  rpcEngine.registerModule('reports', reportMethods);
  rpcEngine.registerModule('ai', aiMethods);

  // System methods
  rpcEngine.register('system.listMethods', async () => rpcEngine.listMethods());
  rpcEngine.register('system.health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
  }));

  // Connect to database
  await connectDatabase();

  // Setup Express
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Mount JSON-RPC 2.0 HTTP transport
  app.use(createHttpTransport());

  // Health check (REST)
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', version: '2.0.0' });
  });

  // Create HTTP server and WebSocket server
  const server = createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  createWsTransport(wss);

  const port = process.env.PORT || 3001;
  server.listen(port, () => {
    console.log(`\n🚀 Finanzas v2.0 Server`);
    console.log(`   HTTP:  http://localhost:${port}/rpc`);
    console.log(`   WS:    ws://localhost:${port}/ws`);
    console.log(`   Methods: ${rpcEngine.listMethods().length} registered`);
    console.log(`   Docs:  http://localhost:${port}/rpc/methods\n`);
  });
}

main().catch(console.error);
