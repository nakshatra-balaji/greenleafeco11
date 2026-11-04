import { formatActivityTime, formatCount, formatTokenAmount } from '@/utils/home-format';

it('formats counts and token amounts', () => {
  expect(formatCount(1240)).toBe('1,240');
  expect(formatTokenAmount(25)).toBe('+25');
  expect(formatTokenAmount(-10)).toBe('-10');
});

it('shows today as a time, then Yesterday, then a date', () => {
  const now = new Date(2026, 10, 4, 15, 0);
  expect(formatActivityTime(new Date(2026, 10, 4, 10, 42).toISOString(), now)).toBe('10:42 am');
  expect(formatActivityTime(new Date(2026, 10, 4, 13, 5).toISOString(), now)).toBe('01:05 pm');
  expect(formatActivityTime(new Date(2026, 10, 3, 9, 0).toISOString(), now)).toBe('Yesterday');
  expect(formatActivityTime(new Date(2026, 9, 5, 9, 0).toISOString(), now)).toBe('Oct 5');
});
