import { Alert } from "@/components/ui/alert";

/** Shown on every dashboard until real data is connected (Phase 2+). */
export function DataPendingNotice() {
  return (
    <Alert variant="info" title="Database not connected yet">
      This is the dashboard layout only. Figures show — and charts stay empty
      until Supabase is connected and real records exist.
    </Alert>
  );
}
