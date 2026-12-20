import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/app.ts';
import { config as serverConfig } from '../server/config.ts';
import { openDatabase, queryOne } from '../server/db/database.ts';
import { seedDatabase } from '../server/db/seed.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

let cachedHandler: ((req: IncomingMessage, res: ServerResponse) => void) | null = null;

function getHandler() {
  if (!cachedHandler) {
    const db = openDatabase(serverConfig.dbPath);
    if (!queryOne(db, 'SELECT 1 FROM pengguna LIMIT 1')) {
      seedDatabase(db);
    }
    cachedHandler = createApp({ db, config: serverConfig }).router.handler;
  }
  return cachedHandler;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    return getHandler()(req, res);
  } catch (error) {
    console.error('API handler error:', error);
    const message = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : 'Internal server error';
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: message }));
  }
}
