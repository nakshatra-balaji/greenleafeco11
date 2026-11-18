import { fireEvent, render, screen } from '@testing-library/react-native';

import { formatTime12, OpportunityTimeSelect } from '@/components/opportunity-time-select';

// Posting an opportunity: start and end times in 12-hour time, in five-minute
// steps, kept as 24-hour "HH:MM" for the form.

describe('formatTime12', () => {
  it.each([
    ['00:00', '12:00 AM'],
    ['09:05', '9:05 AM'],
    ['11:55', '11:55 AM'],
    ['12:00', '12:00 PM'],
    ['13:30', '1:30 PM'],
    ['23:55', '11:55 PM'],
    ['', ''],
  ])('%s is %s', (value, shown) => {
    expect(formatTime12(value)).toBe(shown);
  });
});

describe('the time picker', () => {
  it('shows the chosen time in 12-hour time', async () => {
    await render(<OpportunityTimeSelect label="Starts" value="14:35" onChange={jest.fn()} disabled={false} />);
    expect(screen.getByText('2:35 PM')).toBeOnTheScreen();
  });

  it('offers every five minutes of the day in 12-hour time, and returns 24-hour time', async () => {
    const onChange = jest.fn();
    await render(<OpportunityTimeSelect label="Starts" value="" onChange={onChange} disabled={false} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Starts' }));

    const options = screen.getAllByRole('radio');
    expect(options).toHaveLength(288);
    expect(screen.getByRole('radio', { name: 'Starts 12:00 AM' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Starts 11:55 PM' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Starts 13:00' })).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Starts 9:05 AM' }));
    expect(onChange).toHaveBeenCalledWith('09:05');
  });
});
