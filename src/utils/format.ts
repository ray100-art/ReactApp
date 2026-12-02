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

// Date -> "2 Dec 2026"
export function formatDate(date: Date) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}
