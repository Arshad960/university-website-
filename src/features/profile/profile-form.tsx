"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { updateOwnProfile } from "./actions";
import type { ProfileFormState } from "./types";

interface ProfileFormProps {
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
}

const initialState: ProfileFormState = {};

/** The only profile fields a user may change themselves. */
export function ProfileForm({ phone, dateOfBirth, gender }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateOwnProfile, initialState);

  const values = {
    phone: state.values?.phone ?? phone ?? "",
    dateOfBirth: state.values?.dateOfBirth ?? dateOfBirth ?? "",
    gender: state.values?.gender ?? gender ?? "",
  };

  return (
    <form action={formAction} noValidate className="space-y-5" aria-label="Personal details">
      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          name="phone"
          type="tel"
          label="Phone number"
          autoComplete="tel"
          defaultValue={values.phone}
          error={state.fieldErrors?.phone}
          key={`phone-${values.phone}`}
        />
        <Input
          name="dateOfBirth"
          type="date"
          label="Date of birth"
          autoComplete="bday"
          defaultValue={values.dateOfBirth}
          error={state.fieldErrors?.dateOfBirth}
          key={`dob-${values.dateOfBirth}`}
        />
        <Select
          name="gender"
          label="Gender"
          defaultValue={values.gender}
          error={state.fieldErrors?.gender}
          key={`gender-${values.gender}`}
        >
          <option value="">Prefer not to say</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
        </Select>
      </div>

      {state.error && <Alert variant="danger">{state.error}</Alert>}
      {state.success && <Alert variant="success">Your details were saved.</Alert>}

      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
