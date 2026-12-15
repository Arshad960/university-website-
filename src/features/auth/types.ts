/** State returned by the sign-in server action to the login form. */
export interface AuthFormState {
  /** A problem that is not tied to one field (wrong password, deactivated, ...). */
  error?: string;
  fieldErrors?: { email?: string; password?: string };
  /** Echoed back so the email field is not cleared after a failed attempt. */
  email?: string;
}
