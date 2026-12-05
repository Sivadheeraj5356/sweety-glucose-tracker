import bcrypt from 'bcryptjs';
import { pool } from './db.js';
import { migrate } from './migrate.js';
import { config } from './config.js';
import { todayIn } from './dates.js';
import { SLOT_KEYS } from './slots.js';

export const DEMO_EMAIL = 'demo@sweety.app';
export const DEMO_PASSWORD = 'demo1234';

function shiftDate(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function pseudoValue(dayIndex, slotIndex) {
  const base = [98, 142, 128, 136][slotIndex];
  const wobble = ((dayIndex * 37 + slotIndex * 11) % 31) - 15;
  return base + wobble;
}

export async function seed() {
  await migrate();
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
     RETURNING id`,
    ['Demo Patient', DEMO_EMAIL, hash],
  );
  const userId = rows[0].id;
  await pool.query('DELETE FROM readings WHERE user_id = $1', [userId]);

  const today = todayIn(config.timezone);
  let inserted = 0;
  for (let offset = 0; offset < 70; offset += 1) {
    const date = shiftDate(today, -offset);
    const slotsForDay = offset % 5 === 4 ? SLOT_KEYS.slice(0, 3) : SLOT_KEYS;
    for (const slot of slotsForDay) {
      await pool.query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
        [userId, date, slot, pseudoValue(offset, SLOT_KEYS.indexOf(slot))],
      );
      inserted += 1;
    }
  }
  return { userId, inserted };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { inserted } = await seed();
  console.log(`Seeded demo user ${DEMO_EMAIL} / ${DEMO_PASSWORD} with ${inserted} readings.`);
  await pool.end();
}
