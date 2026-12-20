import type { IncomingMessage, ServerResponse } from 'node:http';

export const config = {
  api: {
    bodyParser: false,
  },
};

let cachedHandler: ((req: IncomingMessage, res: ServerResponse) => void) | null = null;

async function getHandler() {
  if (!cachedHandler) {
    const [{ createApp }, { config: serverConfig }, { openDatabase, queryOne }, { seedDatabase }] =
      await Promise.all([
        import('../server/app.ts'),
        import('../server/config.ts'),
        import('../server/db/database.ts'),
        import('../server/db/seed.ts'),
      ]);
    const db = openDatabase(serverConfig.dbPath);
    if (!queryOne(db, 'SELECT 1 FROM pengguna LIMIT 1')) {
      seedDatabase(db);
    }
    cachedHandler = createApp({ db, config: serverConfig }).router.handler;
  }
  return cachedHandler;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const h = await getHandler();
    return h(req, res);
  } catch (error) {
    console.error('API handler init error:', error);
    const message = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : 'Internal server error';
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: message }));
  }
}
