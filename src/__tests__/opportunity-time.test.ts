import { opportunityInstant, opportunityParts } from '@/utils/opportunity-time';

it('uses the farm zone, including Arizona and daylight saving', () => {
  expect(opportunityInstant('2027-07-01', '09:00', 'America/New_York')).toBe('2027-07-01T13:00:00.000Z');
  expect(opportunityInstant('2027-01-01', '09:00', 'America/New_York')).toBe('2027-01-01T14:00:00.000Z');
  expect(opportunityInstant('2027-07-01', '09:00', 'America/Phoenix')).toBe('2027-07-01T16:00:00.000Z');
  expect(opportunityParts('2027-01-02T04:30:00Z', 'America/Los_Angeles')).toEqual({ date: '2027-01-01', time: '20:30' });
});
it('rejects nonexistent and ambiguous daylight-saving times', () => {
  expect(() => opportunityInstant('2027-03-14', '02:30', 'America/New_York')).toThrow('does not exist');
  expect(() => opportunityInstant('2027-11-07', '01:30', 'America/New_York')).toThrow('occurs twice');
});
it.each([['2027-02-30', '09:00'], ['2027-01-01', '25:00'], ['01/01/2027', '09:00']])('rejects invalid wall-clock input', (date, time) => {
  expect(() => opportunityInstant(date, time, 'America/New_York')).toThrow();
});
