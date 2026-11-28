/**
 * Password policy (AUTHZ-09, docs/review/2026-11-22).
 *
 * Rules:
 *  - Minimum 8 characters
 *  - At least one uppercase letter
 *  - At least one lowercase letter
 *  - At least one digit
 *  - At least one special character
 */

export interface PasswordPolicyResult {
  ok: boolean;
  violations: string[];
}

const MIN_LENGTH = 8;
const SPECIAL_CHARS = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?`~]/;

export function validatePassword(password: string): PasswordPolicyResult {
  const violations: string[] = [];

  if (password.length < MIN_LENGTH) {
    violations.push(`At least ${MIN_LENGTH} characters required`);
  }
  if (!/[A-Z]/.test(password)) {
    violations.push("At least one uppercase letter required");
  }
  if (!/[a-z]/.test(password)) {
    violations.push("At least one lowercase letter required");
  }
  if (!/[0-9]/.test(password)) {
    violations.push("At least one digit required");
  }
  if (!SPECIAL_CHARS.test(password)) {
    violations.push("At least one special character required");
  }

  return { ok: violations.length === 0, violations };
}
