import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../src/stats.js';
import { previousMonthRange, firstOfMonth, isValidDate, todayIn } from '../src/dates.js';
import { parseValue, validateReadingInput, validateSignup } from '../src/validation.js';
import { duplicateMessage } from '../src/slots.js';

test('summarize returns highest, lowest and average rounded to 1 decimal', () => {
  assert.deepEqual(summarize([100, 101, 105]), { count: 3, highest: 105, lowest: 100, average: 102 });
  assert.equal(summarize([100, 101]).average, 100.5);
  assert.equal(summarize([100, 100, 101]).average, 100.3);
});

test('summarize handles no readings', () => {
  assert.deepEqual(summarize([]), { count: 0, highest: null, lowest: null, average: null });
});

test('previous month range follows the selected date', () => {
  assert.deepEqual(previousMonthRange('2026-10-15'), { from: '2026-09-01', to: '2026-09-30' });
  assert.deepEqual(previousMonthRange('2026-03-31'), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(previousMonthRange('2028-03-10'), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(previousMonthRange('2026-01-05'), { from: '2025-12-01', to: '2025-12-31' });
});

test('month start and date validity', () => {
  assert.equal(firstOfMonth('2026-10-15'), '2026-10-01');
  assert.equal(isValidDate('2026-02-30'), false);
  assert.equal(isValidDate('2026-2-3'), false);
  assert.equal(isValidDate('2026-02-28'), true);
});

test('todayIn uses the requested time zone', () => {
  const instant = new Date('2026-12-05T20:30:00Z');
  assert.equal(todayIn('UTC', instant), '2026-12-05');
  assert.equal(todayIn('Asia/Kolkata', instant), '2026-12-06');
});

test('value validation messages', () => {
  assert.equal(parseValue('').error, 'Please enter a glucose value.');
  assert.equal(parseValue(undefined).error, 'Please enter a glucose value.');
  assert.equal(parseValue(39).error, 'Value must be between 40 and 600 mg/dl.');
  assert.equal(parseValue(601).error, 'Value must be between 40 and 600 mg/dl.');
  assert.equal(parseValue(120.5).error, 'Value must be between 40 and 600 mg/dl.');
  assert.equal(parseValue('abc').error, 'Value must be between 40 and 600 mg/dl.');
  assert.equal(parseValue(40).value, 40);
  assert.equal(parseValue('600').value, 600);
});

test('reading input rejects future dates', () => {
  const now = new Date('2026-10-15T08:00:00Z');
  const result = validateReadingInput({ date: '2026-10-17', slot: 'morning', value: 100 }, now);
  assert.equal(result.errors.date, 'Date cannot be in the future.');
  const ok = validateReadingInput({ date: '2026-10-15', slot: 'morning', value: 100 }, now);
  assert.deepEqual(ok.data, { date: '2026-10-15', slot: 'morning', value: 100 });
});

test('signup validation', () => {
  assert.ok(validateSignup({ name: '', email: 'x', password: 'short' }).errors.name);
  assert.ok(validateSignup({ name: 'A', email: 'x', password: 'longenough' }).errors.email);
  assert.ok(validateSignup({ name: 'A', email: 'a@b.co', password: 'short' }).errors.password);
  assert.equal(validateSignup({ name: ' A ', email: 'A@B.co ', password: 'longenough' }).data.email, 'a@b.co');
});

test('duplicate slot message', () => {
  assert.equal(duplicateMessage('after_lunch'), 'You already have an After lunch reading for this date.');
  assert.equal(duplicateMessage('morning'), 'You already have a Morning (fasting) reading for this date.');
});
