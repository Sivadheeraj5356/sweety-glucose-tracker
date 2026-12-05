export function validateReadingForm({ value, date, slot }, today) {
  const errors = {};
  if (value === undefined || value === null || String(value).trim() === '') {
    errors.value = 'Please enter a glucose value.';
  } else {
    const num = Number(value);
    if (!Number.isInteger(num) || num < 40 || num > 600) {
      errors.value = 'Value must be between 40 and 600 mg/dl.';
    }
  }
  if (!date) errors.date = 'Please choose a date.';
  else if (date > today) errors.date = 'Date cannot be in the future.';
  if (!slot) errors.slot = 'Please choose a time slot.';
  return errors;
}
