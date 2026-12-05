import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { validateReadingInput, MESSAGES } from '../validation.js';
import { SLOT_KEYS, slotLabel, duplicateMessage } from '../slots.js';
import { isValidDate } from '../dates.js';

const router = Router();
router.use(requireAuth);

const shape = (row) => ({
  id: row.id,
  date: row.reading_date,
  slot: row.slot,
  slotLabel: slotLabel(row.slot),
  value: row.value,
});

const SLOT_ORDER_SQL = `CASE slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2 WHEN 'after_lunch' THEN 3 ELSE 4 END`;

const fail = (res, status, message, field) =>
  res.status(status).json({ error: message, errors: field ? { [field]: message } : {} });

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const params = [req.userId];
    let where = 'user_id = $1';

    if (req.query.date) {
      if (!isValidDate(req.query.date)) return fail(res, 400, MESSAGES.dateInvalid, 'date');
      params.push(req.query.date);
      where += ` AND reading_date = $${params.length}`;
    }

    const total = await query(`SELECT count(*)::int AS n FROM readings WHERE ${where}`, params);
    const { rows } = await query(
      `SELECT * FROM readings WHERE ${where}
       ORDER BY reading_date DESC, ${SLOT_ORDER_SQL} ASC
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    res.json({
      readings: rows.map(shape),
      page,
      limit,
      total: total.rows[0].n,
      totalPages: Math.max(1, Math.ceil(total.rows[0].n / limit)),
    });
  } catch (err) {
    next(err);
  }
});

async function conflictFor(userId, { date, slot }, ignoreId) {
  const { rows } = await query(
    'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2 AND id <> $3',
    [userId, date, ignoreId ?? 0],
  );
  return rows;
}

router.post('/', async (req, res, next) => {
  try {
    const { errors, data } = validateReadingInput(req.body);
    if (errors) return res.status(400).json({ error: Object.values(errors)[0], errors });

    const sameDay = await conflictFor(req.userId, data);
    if (sameDay.length >= SLOT_KEYS.length) return fail(res, 409, MESSAGES.maxPerDay, 'slot');
    if (sameDay.some((r) => r.slot === data.slot)) {
      return fail(res, 409, duplicateMessage(data.slot), 'slot');
    }

    try {
      const { rows } = await query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4) RETURNING *',
        [req.userId, data.date, data.slot, data.value],
      );
      res.status(201).json({ reading: shape(rows[0]) });
    } catch (err) {
      if (err.code === '23505') {
        return fail(res, 409, duplicateMessage(data.slot), 'slot');
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return fail(res, 404, 'Reading not found.');
    const found = await query('SELECT id FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
    if (!found.rowCount) return fail(res, 404, 'Reading not found.');

    const { errors, data } = validateReadingInput(req.body);
    if (errors) return res.status(400).json({ error: Object.values(errors)[0], errors });

    const sameDay = await conflictFor(req.userId, data, id);
    if (sameDay.some((r) => r.slot === data.slot)) {
      return fail(res, 409, duplicateMessage(data.slot), 'slot');
    }

    const { rows } = await query(
      'UPDATE readings SET reading_date = $1, slot = $2, value = $3 WHERE id = $4 AND user_id = $5 RETURNING *',
      [data.date, data.slot, data.value, id, req.userId],
    );
    res.json({ reading: shape(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return fail(res, 404, 'Reading not found.');
    const result = await query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
    if (!result.rowCount) return fail(res, 404, 'Reading not found.');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
