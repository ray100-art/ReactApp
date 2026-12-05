// Small helpers the admin forms share.

// "2,400" or " 2400 " -> 2400. Anything that isn't a whole number -> null.
export function wholeNumber(text: string): number | null {
  const clean = text.replace(/[,\s]/g, '');
  return /^\d+$/.test(clean) ? Number(clean) : null;
}

// The message to show for a failed action
export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');
