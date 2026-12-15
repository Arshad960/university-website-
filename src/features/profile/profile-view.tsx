import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoList, type InfoItem } from "@/components/ui/info-list";
import { PageHeader } from "@/components/ui/page-header";
import { ROLE_LABEL } from "@/lib/constants/app";
import { formatDate } from "@/lib/format";
import type { CurrentProfile } from "@/lib/auth/session";
import type { MyEnrollment } from "@/services/student-portal";
import { ProfileForm } from "./profile-form";

interface ProfileViewProps {
  profile: CurrentProfile;
  /** Students only: shows class, section and academic year. */
  enrollment?: MyEnrollment | null;
}

/** Read-only account facts plus the few fields a user may edit. */
export function ProfileView({ profile, enrollment }: ProfileViewProps) {
  const items: InfoItem[] = [
    { label: "Full name", value: profile.full_name },
    { label: "Email address", value: profile.email },
    { label: "Role", value: ROLE_LABEL[profile.role] },
  ];

  if (profile.role === "student") {
    items.push(
      { label: "Student ID", value: profile.registration_no },
      { label: "Roll number", value: enrollment?.rollNo },
      { label: "Class", value: enrollment?.class.name },
      { label: "Section", value: enrollment?.section?.name },
      { label: "Academic year", value: enrollment?.academicYear.name },
    );
  }
  if (profile.role === "teacher") {
    items.push({ label: "Employee ID", value: profile.employee_no });
  }
  items.push({ label: "Member since", value: formatDate(profile.created_at) });

  return (
    <>
      <PageHeader
        title="Profile"
        description="Your account details and contact information."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center py-8 text-center">
            <Avatar size="lg" name={profile.full_name} />
            <p className="mt-4 font-display text-lg font-bold text-ink">
              {profile.full_name}
            </p>
            <p className="mt-1 break-all text-sm text-ink-muted">{profile.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge variant="brand">{ROLE_LABEL[profile.role]}</Badge>
              <Badge variant={profile.is_active ? "success" : "danger"}>
                {profile.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Account details</CardTitle>
              <CardDescription>
                Your name, email, ID numbers and role can only be changed by an
                administrator.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <InfoList items={items} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Personal details</CardTitle>
              <CardDescription>You can update these yourself.</CardDescription>
            </CardHeader>
            <CardContent>
              <ProfileForm
                phone={profile.phone}
                dateOfBirth={profile.date_of_birth}
                gender={profile.gender}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
