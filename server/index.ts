import { config } from './config.ts';
import { openDatabase, queryOne } from './db/database.ts';
import { createApp } from './app.ts';

const db = openDatabase(config.dbPath);
const { router } = createApp({ db });

if (!queryOne(db, 'SELECT 1 FROM pengguna LIMIT 1')) {
  console.warn('Database masih kosong. Isi data awal dengan: npm run db:seed');
}

router.listen(config.port);
console.log(`API berjalan di http://localhost:${config.port}/api  (database: ${config.dbPath})`);
