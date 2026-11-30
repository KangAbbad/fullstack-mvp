/** Calendar date `YYYY-MM-DD` in Asia/Jakarta. Same helper used to reject future invoice issue dates. */
export function jakartaTodayIsoDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
