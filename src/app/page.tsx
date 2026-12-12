import { redirect } from "next/navigation";

// Authentication is added in Phase 3; until then the entry point is the sign-in page.
export default function Home() {
  redirect("/login");
}
