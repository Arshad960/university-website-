import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { ROLE_LABEL } from "@/lib/constants/app";
import type { UserRole } from "@/types";

interface ProfileViewProps {
  role: UserRole;
}

/**
 * Profile layout shared by all roles. Fields are read-only placeholders
 * until authentication and the profiles table exist (Phases 2-3).
 */
export function ProfileView({ role }: ProfileViewProps) {
  return (
    <>
      <PageHeader
        title="Profile"
        description="Your account details and contact information."
      />

      <Alert variant="info" title="Profile data is not connected yet">
        Account details load after sign-in is built. The form below is disabled
        until then.
      </Alert>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center py-8 text-center">
            <Avatar size="lg" name={ROLE_LABEL[role]} />
            <p className="mt-4 font-display text-lg font-bold text-ink">
              Not signed in
            </p>
            <Badge variant="brand" className="mt-2">
              {ROLE_LABEL[role]}
            </Badge>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Personal information</CardTitle>
            <CardDescription>
              You will be able to update these details once you are signed in.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" aria-label="Profile details">
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label="Full name" placeholder="—" disabled />
                <Input label="Email address" type="email" placeholder="—" disabled />
                <Input label="Phone number" type="tel" placeholder="—" disabled />
                <Input label="Department" placeholder="—" disabled />
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled>
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
