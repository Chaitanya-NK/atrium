/** Dates as emails write them, in plain English: "Mon 4 Jan", "Monday 4 January". */
const short = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const long = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const at = (day: string) => new Date(`${day}T00:00:00Z`);

export const emailDay = (day: string) => short.format(at(day)).replace(',', '');
export const emailDayLong = (day: string) => long.format(at(day)).replace(',', '');
