// Small helpers for showing the signed-in person's details.

// "Jane Wanjiku" -> "Jane"
export function getFirstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? '';
}

// "Jane Wanjiku" -> "JW", "jane" -> "J", "" -> ""
export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '';
  }
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

// "Good morning" / "Good afternoon" / "Good evening", based on the phone's clock
export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}
