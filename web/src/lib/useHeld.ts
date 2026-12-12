import { useState } from "react";

/**
 * Keeps returning the last loaded value while the next one is on its way, so a
 * list doesn't blink empty on every keystroke or page change.
 */
export function useHeld<T>(value: T | undefined): T | undefined {
  const [held, setHeld] = useState(value);
  if (value !== undefined && value !== held) setHeld(value);
  return value ?? held;
}
