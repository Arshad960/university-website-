"use client";

import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/ui/empty-state";
import { CHART_COLORS } from "@/lib/constants/app";
import type { ChartDatum, ChartSeries } from "@/types";

const FALLBACK_COLORS = Object.values(CHART_COLORS);

interface BarChartViewProps {
  data: ChartDatum[];
  xKey: string;
  series: ChartSeries[];
  emptyTitle?: string;
  emptyDescription?: string;
}

/** Bar chart that shows an empty state until real data is passed in. */
export function BarChartView({
  data,
  xKey,
  series,
  emptyTitle = "No data yet",
  emptyDescription = "This chart fills in once the database is connected.",
}: BarChartViewProps) {
  if (data.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title={emptyTitle}
        description={emptyDescription}
        className="h-72"
      />
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e7ee" />
          <XAxis dataKey={xKey} tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip cursor={{ fill: "#f1f5f9" }} />
          {series.length > 1 && <Legend />}
          {series.map((item, index) => (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              fill={item.color ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length]}
              radius={[6, 6, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
