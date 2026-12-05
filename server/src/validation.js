import { SLOT_KEYS } from './slots.js';
import { isValidDate, todayIn } from './dates.js';
import { config } from './config.js';

export const MESSAGES = {
  valueRequired: 'Please enter a glucose value.',
  valueRange: 'Value must be between 40 and 600 mg/dl.',
  dateRequired: 'Please choose a date.',
  dateInvalid: 'Please enter a valid date.',
  dateFuture: 'Date cannot be in the future.',
  slotRequired: 'Please choose a time slot.',
  maxPerDay: 'You can add only 4 readings per day.',
};

export function parseValue(raw) {
  if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
    return { error: MESSAGES.valueRequired };
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isInteger(num) || num < 40 || num > 600) {
    return { error: MESSAGES.valueRange };
  }
  return { value: num };
}

export function validateReadingInput(body, now = new Date()) {
  const errors = {};
  const input = body || {};

  const parsed = parseValue(input.value);
  if (parsed.error) errors.value = parsed.error;

  if (!input.date) {
    errors.date = MESSAGES.dateRequired;
  } else if (!isValidDate(input.date)) {
    errors.date = MESSAGES.dateInvalid;
  } else if (input.date > todayIn(config.timezone, now)) {
    errors.date = MESSAGES.dateFuture;
  }

  if (!input.slot || !SLOT_KEYS.includes(input.slot)) {
    errors.slot = MESSAGES.slotRequired;
  }

  if (Object.keys(errors).length) return { errors };
  return { data: { value: parsed.value, date: input.date, slot: input.slot } };
}

export function validateSignup(body) {
  const errors = {};
  const { name, email, password } = body || {};
  if (typeof name !== 'string' || !name.trim()) errors.name = 'Please enter your name.';
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (typeof password !== 'string' || password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }
  if (Object.keys(errors).length) return { errors };
  return { data: { name: name.trim(), email: email.trim().toLowerCase(), password } };
}
