import { normalizePhone } from '../config.js';
import { db } from '../db/database.js';

const input = process.argv[2];
if (!input) {
  console.error('Usage: npx tsx src/scripts/make-admin.ts +998901234567');
  process.exit(1);
}

const phone = normalizePhone(input);
const existing = db.prepare(`SELECT id, role FROM users WHERE phone = ?`).get(phone) as { id: number; role: string } | undefined;

if (existing) {
  db.prepare(`UPDATE users SET role = 'admin', updated_at = datetime('now') WHERE id = ?`).run(existing.id);
  console.log(`Updated user +${phone} (id=${existing.id}) -> admin`);
} else {
  const info = db
    .prepare(`INSERT INTO users (phone, name, role, store_name) VALUES (?, 'Administrator', 'admin', 'LADONIS Official')`)
    .run(phone);
  console.log(`Created admin user +${phone} (id=${info.lastInsertRowid})`);
}
