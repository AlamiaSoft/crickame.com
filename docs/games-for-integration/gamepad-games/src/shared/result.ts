export type Outcome<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; message: string };

export const ok = <T,>(value: T): Outcome<T> => ({ ok: true, value });
export const fail = (code: string, message: string): Outcome<never> => ({ ok: false, code, message });
