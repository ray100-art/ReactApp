// Turning numbers into the text shoppers see.

// 12500 -> "12,500"
function withCommas(n: number) {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// 12500 -> "KSh 12,500"
export function formatPrice(amount: number) {
  return `KSh ${withCommas(amount)}`;
}

// price 899, was 1500 -> 40 (percent off). 0 when not on sale.
export function discountPercent(price: number, originalPrice?: number) {
  if (!originalPrice || originalPrice <= price) {
    return 0;
  }
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

// 12800 -> "12.8k sold", 940 -> "940 sold"
export function formatSold(sold: number) {
  if (sold >= 1000) {
    const thousands = (sold / 1000).toFixed(1).replace(/\.0$/, '');
    return `${thousands}k sold`;
  }
  return `${sold} sold`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Date -> "2 Dec 2026"
export function formatDate(date: Date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// Date -> "2 Dec"
export function formatDayMonth(date: Date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

// Two days -> "1–7 Dec", "29 Nov – 5 Dec", or just "5 Dec" for one day.
// Across a new year the years are added: "29 Dec 2026 – 4 Jan 2027".
export function formatDayRange(from: Date, to: Date) {
  if (from.getFullYear() !== to.getFullYear()) return `${formatDate(from)} – ${formatDate(to)}`;
  if (from.getMonth() === to.getMonth() && from.getDate() === to.getDate()) return formatDayMonth(from);
  if (from.getMonth() === to.getMonth()) return `${from.getDate()}–${formatDayMonth(to)}`;
  return `${formatDayMonth(from)} – ${formatDayMonth(to)}`;
}

// How long ago, for queues: "12 min", "5 h", "2 days"
export function formatAge(date: Date, now: Date = new Date()) {
  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day' : `${days} days`;
}

// Date and time -> "2 Dec 2026, 14:05"
export function formatDateTime(date: Date) {
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${formatDate(date)}, ${time}`;
}
