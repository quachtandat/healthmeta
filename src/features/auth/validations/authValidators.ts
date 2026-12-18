/** Shared validation rules for authentication forms. */
export type AuthValidator<T> = (value: T) => string | null;

/** Counts UTF-8 bytes to match the backend password length contract. */
export function utf8ByteLength(value: string): number {
  return Array.from(value).reduce((total, character) => {
    const point = character.codePointAt(0) ?? 0;
    return total + (point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4);
  }, 0);
}

/** Uses the same password policy for registration and password recovery. */
export function isStrongPassword(value: string): boolean {
  const bytes = utf8ByteLength(value);
  return bytes >= 8 && bytes <= 72
    && /[A-Z]/.test(value)
    && /[a-z]/.test(value)
    && /[0-9]/.test(value)
    && /[^A-Za-z0-9]/.test(value);
}
