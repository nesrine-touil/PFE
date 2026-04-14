import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useI18n } from "../i18n/I18nProvider";
import { useTheme } from "../hooks/useTheme";

function ProductionLineChart({ data, note }) {
  const { t } = useI18n();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const gridColor = isDark ? "#334155" : "#e5e7eb";
  const tickColor = isDark ? "#94a3b8" : "#9ca3af";
  const tooltipBg = isDark ? "#1e293b" : "#ffffff";
  const tooltipBorder = isDark ? "#334155" : "#e5e7eb";

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 dark:text-slate-500 text-sm">
        {t("chart.noData")}
      </div>
    );
  }

  return (
    <div data-testid="section-chart">
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: tickColor }}
            tickLine={false}
            axisLine={{ stroke: gridColor }}
          />
          <YAxis
            tick={{ fontSize: 11, fill: tickColor }}
            tickLine={false}
            axisLine={false}
            width={45}
          />
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              border: `1px solid ${tooltipBorder}`,
              fontSize: "13px",
              boxShadow: isDark ? "none" : "0 4px 6px -1px rgb(0 0 0 / 0.05)",
              backgroundColor: tooltipBg,
              color: isDark ? "#e2e8f0" : "#1f2937",
            }}
          />
          <Line
            type="monotone"
            dataKey="productionTotal"
            stroke="#4f46e5"
            strokeWidth={2}
            dot={{ r: 2.5, fill: "#4f46e5" }}
            activeDot={{ r: 5, stroke: "#4f46e5", strokeWidth: 2, fill: isDark ? "#1e293b" : "#fff" }}
            name="Production"
          />
        </LineChart>
      </ResponsiveContainer>
      {note && (
        <p className="text-xs text-gray-400 dark:text-slate-500 mt-2 text-center" data-testid="text-chart-note">{note}</p>
      )}
    </div>
  );
}

export default ProductionLineChart;
