export const SLOTS = [
  { key: 'morning', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

export const SLOT_KEYS = SLOTS.map((s) => s.key);

export const slotLabel = (key) => SLOTS.find((s) => s.key === key)?.label;

export const slotOrder = (key) => SLOT_KEYS.indexOf(key);

export function duplicateMessage(key) {
  const label = slotLabel(key);
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
}
