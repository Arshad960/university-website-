"use client";

import { TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/ui/empty-state";
import { CHART_COLORS } from "@/lib/constants/app";
import type { ChartDatum, ChartSeries } from "@/types";

const FALLBACK_COLORS = Object.values(CHART_COLORS);

interface LineChartViewProps {
  data: ChartDatum[];
  xKey: string;
  series: ChartSeries[];
  emptyTitle?: string;
  emptyDescription?: string;
}

/** Line chart that shows an empty state until real data is passed in. */
export function LineChartView({
  data,
  xKey,
  series,
  emptyTitle = "No data yet",
  emptyDescription = "This chart fills in once the database is connected.",
}: LineChartViewProps) {
  if (data.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title={emptyTitle}
        description={emptyDescription}
        className="h-72"
      />
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e7ee" />
          <XAxis dataKey={xKey} tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip />
          {series.length > 1 && <Legend />}
          {series.map((item, index) => (
            <Line
              key={item.key}
              type="monotone"
              dataKey={item.key}
              name={item.label}
              stroke={item.color ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length]}
              strokeWidth={2.5}
              dot={{ r: 3 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
