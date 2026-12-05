// A one-time message for the next screen, e.g. "Product added." shown on the
// product's page after the Add product form closes. The form leaves it here;
// the page takes it (which removes it) when it comes into view, so it's
// shown once and doesn't come back on the next visit.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

const waiting = new Map<string, string>();

export function leaveMessage(key: string, text: string) {
  waiting.set(key, text);
}

// The message left for `key`, if any. It stays on screen until the next one.
export function useLeftMessage(key: string): string {
  const [text, setText] = useState('');
  useFocusEffect(useCallback(() => {
    const left = waiting.get(key);
    if (left !== undefined) {
      waiting.delete(key);
      setText(left);
    }
  }, [key]));
  return text;
}
