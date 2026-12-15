export interface ProfileFormState {
  success?: boolean;
  error?: string;
  fieldErrors?: { phone?: string; dateOfBirth?: string; gender?: string };
  /** Echoed back after a failed save so the form keeps what the user typed. */
  values?: { phone: string; dateOfBirth: string; gender: string };
}
