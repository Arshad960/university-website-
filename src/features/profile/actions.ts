"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { ProfileFormState } from "./types";

const PHONE_PATTERN = /^[+0-9()\-\s]{7,20}$/;
const GENDERS = ["male", "female", "other"] as const;
type GenderValue = (typeof GENDERS)[number];

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * Update the signed-in user's own contact details.
 *
 * Only phone, date of birth and gender can be changed here. The id comes from
 * the verified session (never from the form), the update is limited to the
 * user's own row, and the database additionally refuses any change to role,
 * status, email or ID numbers by non-admins.
 */
export async function updateOwnProfile(
  _previous: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const phone = String(formData.get("phone") ?? "").trim();
  const dateOfBirth = String(formData.get("dateOfBirth") ?? "").trim();
  const gender = String(formData.get("gender") ?? "").trim();
  const values = { phone, dateOfBirth, gender };

  const fieldErrors: NonNullable<ProfileFormState["fieldErrors"]> = {};
  if (phone && !PHONE_PATTERN.test(phone)) {
    fieldErrors.phone = "Use 7–20 digits; spaces, +, ( ) and - are allowed.";
  }
  if (dateOfBirth) {
    if (!isRealDate(dateOfBirth)) {
      fieldErrors.dateOfBirth = "Enter a valid date.";
    } else if (dateOfBirth < "1900-01-01" || dateOfBirth > new Date().toISOString().slice(0, 10)) {
      fieldErrors.dateOfBirth = "Enter a date between 1900 and today.";
    }
  }
  if (gender && !GENDERS.includes(gender as GenderValue)) {
    fieldErrors.gender = "Choose one of the listed options.";
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const current = await getCurrentProfile();
  if (!current || !current.is_active) {
    return { values, error: "Your session has ended. Please sign in again." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({
      phone: phone || null,
      date_of_birth: dateOfBirth || null,
      gender: gender ? (gender as GenderValue) : null,
    })
    .eq("id", current.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { values, error: "We could not save your changes. Please try again." };
  }

  revalidatePath("/", "layout");
  return { success: true, values };
}
