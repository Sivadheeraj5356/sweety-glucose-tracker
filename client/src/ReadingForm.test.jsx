import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import ReadingForm from './ReadingForm.jsx';

function setup(props = {}) {
  const onSubmit = vi.fn().mockResolvedValue();
  render(<ReadingForm date="2026-10-15" today="2026-10-15" onSubmit={onSubmit} {...props} />);
  return { onSubmit, user: userEvent.setup() };
}

describe('ReadingForm', () => {
  it('asks for a value when it is empty', async () => {
    const { onSubmit, user } = setup();
    await user.selectOptions(screen.getByLabelText('Time slot'), 'morning');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(['39', '601', '99.5', 'abc'])('rejects %s', async (bad) => {
    const { onSubmit, user } = setup();
    await user.selectOptions(screen.getByLabelText('Time slot'), 'morning');
    await user.type(screen.getByLabelText('Glucose (mg/dl)'), bad);
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a future date', async () => {
    const { onSubmit, user } = setup({ date: '2026-10-16' });
    await user.selectOptions(screen.getByLabelText('Time slot'), 'morning');
    await user.type(screen.getByLabelText('Glucose (mg/dl)'), '110');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a valid reading', async () => {
    const { onSubmit, user } = setup();
    await user.selectOptions(screen.getByLabelText('Time slot'), 'after_lunch');
    await user.type(screen.getByLabelText('Glucose (mg/dl)'), '132');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(onSubmit).toHaveBeenCalledWith({ date: '2026-10-15', slot: 'after_lunch', value: 132 });
  });

  it('shows the server message when the API rejects the reading', async () => {
    const { user } = setup({
      onSubmit: vi.fn().mockRejectedValue(new Error('You already have an After lunch reading for this date.')),
    });
    await user.selectOptions(screen.getByLabelText('Time slot'), 'after_lunch');
    await user.type(screen.getByLabelText('Glucose (mg/dl)'), '132');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('You already have an After lunch reading for this date.');
  });
});
