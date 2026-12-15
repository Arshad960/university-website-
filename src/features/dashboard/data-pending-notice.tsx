import { Alert } from "@/components/ui/alert";

/** Shown on dashboards whose figures are not built yet. */
export function DataPendingNotice() {
  return (
    <Alert variant="info" title="This dashboard is still being built">
      Figures show — and charts stay empty until the features behind them are
      added in later phases.
    </Alert>
  );
}
