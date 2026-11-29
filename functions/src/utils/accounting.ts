import { HttpsError } from 'firebase-functions/v2/https';

export function assertPositiveInt(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new HttpsError('invalid-argument', `${fieldName} must be a positive integer in Paisa.`);
  }
  return value;
}

export function assertNonNegativeInt(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new HttpsError('invalid-argument', `${fieldName} must be a non-negative integer in Paisa.`);
  }
  return value;
}

export function assertNonEmptyString(value: unknown, fieldName: string, maxLen = 140): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maxLen) {
    throw new HttpsError('invalid-argument', `${fieldName} must be a non-empty string (max ${maxLen} chars).`);
  }
  return value.trim();
}
