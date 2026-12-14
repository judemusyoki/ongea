import { createServer, type Server, type ServerResponse } from 'node:http';
import { attachGateway, type GatewayOptions } from './gateway';
import { Hub, type HubOptions } from './hub';

export interface AppOptions extends HubOptions, GatewayOptions {}

export interface App {
  server: Server;
  hub: Hub;
  close(): Promise<void>;
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(body));
}

/** Wires the hub to an HTTP server with the WebSocket gateway attached. Call `server.listen` to start it. */
export function createApp(options: AppOptions): App {
  const hub = new Hub(options);

  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    if (req.method === 'GET' && pathname === '/health') {
      json(res, 200, { status: 'ok', uptimeSec: Math.round(process.uptime()), ...hub.stats() });
    } else if (req.method === 'GET' && pathname === '/api/channels') {
      json(res, 200, hub.listChannels());
    } else {
      json(res, 404, { error: 'not_found' });
    }
  });

  const wss = attachGateway(server, hub, options);

  return {
    server,
    hub,
    close: () =>
      new Promise((resolve) => {
        for (const ws of wss.clients) ws.close(1001, 'server shutting down');
        wss.close();
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
