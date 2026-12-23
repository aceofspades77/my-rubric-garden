/** The only address allowed to use this app. The database enforces the same rule. */
export const ALLOWED_EMAIL = "acealba1999@gmail.com";

/** Whole-address match, compared in lower case. */
export function isAllowedEmail(email: string | null | undefined): boolean {
  return typeof email === "string" && email.toLowerCase() === ALLOWED_EMAIL;
}
