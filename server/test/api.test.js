import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { startTestDatabase } from './helpers.js';

let stop;
let app;
let pool;
let todayIn;

before(async () => {
  stop = await startTestDatabase();
  process.env.JWT_SECRET = 'test-secret';
  process.env.APP_TIMEZONE = 'UTC';
  const { createApp } = await import('../src/app.js');
  const { migrate } = await import('../src/migrate.js');
  ({ pool } = await import('../src/db.js'));
  ({ todayIn } = await import('../src/dates.js'));
  await migrate();
  app = createApp();
});

after(async () => {
  await pool.end();
  await stop();
});

async function signup(email, name = 'Test User') {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'password123' });
  assert.equal(res.status, 201);
  return res.body.token;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const add = (token, body) => request(app).post('/api/readings').set(auth(token)).send(body);

test('register stores a bcrypt hash and login returns a token', async () => {
  await signup('hash@example.com');
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE email = $1', ['hash@example.com']);
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
  assert.ok(!rows[0].password_hash.includes('password123'));

  const ok = await request(app).post('/api/auth/login').send({ email: 'hash@example.com', password: 'password123' });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  const bad = await request(app).post('/api/auth/login').send({ email: 'hash@example.com', password: 'wrongpass1' });
  assert.equal(bad.status, 401);
});

test('duplicate email is rejected', async () => {
  await signup('dup@example.com');
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Again', email: 'DUP@example.com', password: 'password123' });
  assert.equal(res.status, 409);
});

test('readings require a token', async () => {
  const res = await request(app).get('/api/readings');
  assert.equal(res.status, 401);
});

test('validation messages from the brief', async () => {
  const token = await signup('validation@example.com');
  const today = todayIn('UTC');

  let res = await add(token, { date: today, slot: 'morning' });
  assert.equal(res.status, 400);
  assert.equal(res.body.errors.value, 'Please enter a glucose value.');

  res = await add(token, { date: today, slot: 'morning', value: 30 });
  assert.equal(res.body.errors.value, 'Value must be between 40 and 600 mg/dl.');

  res = await add(token, { date: today, slot: 'morning', value: 99.5 });
  assert.equal(res.body.errors.value, 'Value must be between 40 and 600 mg/dl.');

  res = await add(token, { date: '2999-01-01', slot: 'morning', value: 100 });
  assert.equal(res.body.errors.date, 'Date cannot be in the future.');

  res = await add(token, { date: today, slot: 'morning', value: 100 });
  assert.equal(res.status, 201);
  assert.equal(res.body.reading.slotLabel, 'Morning (fasting)');
});

test('only one reading per slot per day and at most four per day', async () => {
  const token = await signup('slots@example.com');
  const date = '2026-01-10';
  assert.equal((await add(token, { date, slot: 'after_lunch', value: 120 })).status, 201);

  let res = await add(token, { date, slot: 'after_lunch', value: 130 });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'You already have an After lunch reading for this date.');

  for (const slot of ['morning', 'after_breakfast', 'after_dinner']) {
    assert.equal((await add(token, { date, slot, value: 110 })).status, 201);
  }
  res = await add(token, { date, slot: 'morning', value: 111 });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'You can add only 4 readings per day.');
});

test('users only see their own readings', async () => {
  const a = await signup('own-a@example.com');
  const b = await signup('own-b@example.com');
  const created = await add(a, { date: '2026-01-11', slot: 'morning', value: 90 });
  await add(b, { date: '2026-01-11', slot: 'morning', value: 150 });

  const listB = await request(app).get('/api/readings').set(auth(b));
  assert.equal(listB.body.total, 1);
  assert.equal(listB.body.readings[0].value, 150);

  const id = created.body.reading.id;
  assert.equal((await request(app).put(`/api/readings/${id}`).set(auth(b)).send({ date: '2026-01-11', slot: 'morning', value: 60 })).status, 404);
  assert.equal((await request(app).delete(`/api/readings/${id}`).set(auth(b))).status, 404);
});

test('edit and delete a reading', async () => {
  const token = await signup('edit@example.com');
  const created = await add(token, { date: '2026-01-12', slot: 'morning', value: 90 });
  await add(token, { date: '2026-01-12', slot: 'after_dinner', value: 140 });
  const id = created.body.reading.id;

  let res = await request(app).put(`/api/readings/${id}`).set(auth(token)).send({ date: '2026-01-12', slot: 'morning', value: 95 });
  assert.equal(res.status, 200);
  assert.equal(res.body.reading.value, 95);

  res = await request(app).put(`/api/readings/${id}`).set(auth(token)).send({ date: '2026-01-12', slot: 'after_dinner', value: 95 });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'You already have an After dinner reading for this date.');

  res = await request(app).put(`/api/readings/${id}`).set(auth(token)).send({ date: '2026-01-12', slot: 'morning', value: 700 });
  assert.equal(res.status, 400);

  assert.equal((await request(app).delete(`/api/readings/${id}`).set(auth(token))).status, 204);
  const list = await request(app).get('/api/readings').set(auth(token));
  assert.equal(list.body.total, 1);
});

test('pagination on GET /readings', async () => {
  const token = await signup('pages@example.com');
  for (const day of ['01', '02', '03']) {
    await add(token, { date: `2026-01-${day}`, slot: 'morning', value: 100 });
    await add(token, { date: `2026-01-${day}`, slot: 'after_lunch', value: 120 });
  }
  const res = await request(app).get('/api/readings?page=2&limit=4').set(auth(token));
  assert.equal(res.body.total, 6);
  assert.equal(res.body.totalPages, 2);
  assert.equal(res.body.readings.length, 2);
});

test('daily, month-to-date and previous month reports', async () => {
  const token = await signup('reports@example.com');
  const rows = [
    ['2026-09-05', 'morning', 100],
    ['2026-09-30', 'after_dinner', 160],
    ['2026-10-01', 'morning', 90],
    ['2026-10-15', 'morning', 100],
    ['2026-10-15', 'after_breakfast', 141],
    ['2026-10-15', 'after_lunch', 120],
    ['2026-10-16', 'morning', 500],
    ['2026-08-31', 'morning', 300],
  ];
  for (const [date, slot, value] of rows) {
    assert.equal((await add(token, { date, slot, value })).status, 201);
  }

  const daily = await request(app).get('/api/reports/daily?date=2026-10-15').set(auth(token));
  assert.equal(daily.body.count, 3);
  assert.equal(daily.body.highest, 141);
  assert.equal(daily.body.lowest, 100);
  assert.equal(daily.body.average, 120.3);
  assert.deepEqual(daily.body.readings.map((r) => r.slotLabel), ['Morning (fasting)', 'After breakfast', 'After lunch']);

  const mtd = await request(app).get('/api/reports/month-to-date?date=2026-10-15').set(auth(token));
  assert.equal(mtd.body.from, '2026-10-01');
  assert.equal(mtd.body.to, '2026-10-15');
  assert.equal(mtd.body.count, 4);
  assert.equal(mtd.body.average, 112.8);

  const monthly = await request(app).get('/api/reports/monthly?date=2026-10-15').set(auth(token));
  assert.equal(monthly.body.from, '2026-09-01');
  assert.equal(monthly.body.to, '2026-09-30');
  assert.equal(monthly.body.count, 2);
  assert.equal(monthly.body.highest, 160);
  assert.equal(monthly.body.lowest, 100);
  assert.equal(monthly.body.average, 130);
});

test('reports with no readings return an empty summary', async () => {
  const token = await signup('empty@example.com');
  const res = await request(app).get('/api/reports/daily?date=2026-10-15').set(auth(token));
  assert.equal(res.status, 200);
  assert.deepEqual(
    { count: res.body.count, highest: res.body.highest, lowest: res.body.lowest, average: res.body.average },
    { count: 0, highest: null, lowest: null, average: null },
  );
  const bad = await request(app).get('/api/reports/daily?date=nope').set(auth(token));
  assert.equal(bad.status, 400);
});

test('reports only count the signed-in user', async () => {
  const a = await signup('rep-a@example.com');
  const b = await signup('rep-b@example.com');
  await add(a, { date: '2026-10-15', slot: 'morning', value: 100 });
  await add(b, { date: '2026-10-15', slot: 'morning', value: 300 });
  const res = await request(app).get('/api/reports/daily?date=2026-10-15').set(auth(a));
  assert.equal(res.body.highest, 100);
});
