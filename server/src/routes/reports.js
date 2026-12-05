import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { isValidDate, todayIn, firstOfMonth, previousMonthRange } from '../dates.js';
import { summarize } from '../stats.js';
import { slotLabel } from '../slots.js';
import { config } from '../config.js';
import { MESSAGES } from '../validation.js';

const router = Router();
router.use(requireAuth);

function selectedDate(req, res, next) {
  const date = req.query.date || todayIn(config.timezone);
  if (!isValidDate(date)) return res.status(400).json({ error: MESSAGES.dateInvalid });
  req.selectedDate = date;
  next();
}

router.use(selectedDate);

async function readingsBetween(userId, from, to) {
  const { rows } = await query(
    `SELECT id, reading_date, slot, value FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
     ORDER BY reading_date ASC, CASE slot WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2 WHEN 'after_lunch' THEN 3 ELSE 4 END`,
    [userId, from, to],
  );
  return rows;
}

async function buildReport(req, type, from, to) {
  const rows = await readingsBetween(req.userId, from, to);
  const report = {
    type,
    selectedDate: req.selectedDate,
    from,
    to,
    ...summarize(rows.map((r) => r.value)),
  };
  if (type === 'daily') {
    report.readings = rows.map((r) => ({
      id: r.id,
      slot: r.slot,
      slotLabel: slotLabel(r.slot),
      value: r.value,
    }));
  }
  return report;
}

router.get('/daily', async (req, res, next) => {
  try {
    res.json(await buildReport(req, 'daily', req.selectedDate, req.selectedDate));
  } catch (err) {
    next(err);
  }
});

router.get('/month-to-date', async (req, res, next) => {
  try {
    res.json(await buildReport(req, 'month-to-date', firstOfMonth(req.selectedDate), req.selectedDate));
  } catch (err) {
    next(err);
  }
});

router.get('/monthly', async (req, res, next) => {
  try {
    const { from, to } = previousMonthRange(req.selectedDate);
    res.json(await buildReport(req, 'monthly', from, to));
  } catch (err) {
    next(err);
  }
});

router.get('/series', async (req, res, next) => {
  try {
    const from = firstOfMonth(req.selectedDate);
    const rows = await readingsBetween(req.userId, from, req.selectedDate);
    const byDate = new Map();
    for (const r of rows) {
      const bucket = byDate.get(r.reading_date) || [];
      bucket.push(r.value);
      byDate.set(r.reading_date, bucket);
    }
    const points = [...byDate.entries()].map(([date, values]) => ({
      date,
      average: summarize(values).average,
      highest: Math.max(...values),
      lowest: Math.min(...values),
    }));
    res.json({ from, to: req.selectedDate, points });
  } catch (err) {
    next(err);
  }
});

export default router;
