import { useState, useEffect, useCallback } from "react";
import { BarChart3, Gauge, CheckCircle, Activity, Shield, Loader2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { useI18n } from "../i18n/I18nProvider";
import { fetchKpis, fetchWorkUnits } from "../api/client";
import { useTheme } from "../hooks/useTheme";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import CalendarPicker from "../components/CalendarPicker";
import WorkUnitCombobox from "../components/WorkUnitCombobox";
import FilterField from "../components/FilterField";
import RefreshIndicator from "../components/RefreshIndicator";
import { ui } from "../components/uiStyles";

function KpiSummaryCard({ title, value, unit, icon: Icon, color }) {
  const colorMap = {
    green: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
    blue: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800",
    indigo: "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800",
    orange: "bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800",
    red: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800",
  };
  const iconBg = {
    green: "bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400",
    blue: "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400",
    indigo: "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400",
    orange: "bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400",
    red: "bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400",
  };

  return (
    <div className={`rounded-2xl border p-5 ${colorMap[color] || colorMap.blue}`} data-testid={`card-kpi-${title.toLowerCase().replace(/\s/g, "-")}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium opacity-80">{title}</span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg[color] || iconBg.blue}`}>
          <Icon className="w-4.5 h-4.5" />
        </div>
      </div>
      <div className="text-3xl font-bold tracking-tight">
        {value != null ? value : "--"}{unit && <span className="text-lg font-medium ml-1">{unit}</span>}
      </div>
    </div>
  );
}

function Kpis() {
  const { t } = useI18n();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const today = new Date().toISOString().split("T")[0];
  const thirtyAgo = new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0];

  const [from, setFrom] = useState(thirtyAgo);
  const [to, setTo] = useState(today);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [allWorkUnits, setAllWorkUnits] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    fetchWorkUnits().then((res) => {
      if (res.workUnits) setAllWorkUnits(res.workUnits);
    }).catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { from, to };
      if (selectedUnit) params.workUnit = selectedUnit;
      const res = await fetchKpis(params);
      setData(res);
    } catch (err) {
      console.error("KPI load error:", err);
    } finally {
      setLoading(false);
    }
  }, [from, to, selectedUnit]);

  // Silent background refresh — no loading spinner
  const silentRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const params = { from, to };
      if (selectedUnit) params.workUnit = selectedUnit;
      const res = await fetchKpis(params);
      setData(res);
    } catch {
      // silent
    } finally {
      setIsRefreshing(false);
    }
  }, [from, to, selectedUnit]);

  useEffect(() => { loadData(); }, [loadData]);

  const { lastRefreshed, countdownSecs, triggerRefresh } = useAutoRefresh(silentRefresh);

  const handleManualRefresh = useCallback(() => {
    triggerRefresh();
  }, [triggerRefresh]);

  const summary = data?.summary || {};
  const series = data?.daily || [];
  const workUnits = data?.workUnits || [];

  const oeeColor = summary.avgOee >= 75 ? "green" : summary.avgOee >= 60 ? "orange" : "red";
  const qualityColor = summary.avgQuality >= 98 ? "green" : summary.avgQuality >= 95 ? "orange" : "red";

  const chartColors = {
    oee: "#6366f1",
    quality: "#10b981",
    performance: "#f59e0b",
  };

  return (
    <div className={ui.page}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={ui.cardHeaderTitle} data-testid="text-kpis-title">
            {t("kpis.title")}
          </h1>
          <p className={ui.cardHeaderSub}>{t("kpis.subtitle")}</p>
        </div>
        <RefreshIndicator
          lastRefreshed={lastRefreshed}
          countdownSecs={countdownSecs}
          onRefresh={handleManualRefresh}
          isRefreshing={isRefreshing}
          compact
        />
      </div>

      <div className={ui.filterBar}>
        <div className={ui.filterRow}>
          <FilterField label={t("prod.from")}>
            <CalendarPicker value={from} onChange={setFrom} testId="input-kpi-from" />
          </FilterField>
          <FilterField label={t("prod.to")}>
            <CalendarPicker value={to} onChange={setTo} testId="input-kpi-to" />
          </FilterField>
          <FilterField label={t("filter.allUnits").split(" ").pop()}>
            <WorkUnitCombobox
              workUnits={allWorkUnits.length > 0 ? allWorkUnits : workUnits}
              value={selectedUnit || ""}
              onChange={(v) => setSelectedUnit(v === "All" ? "" : v)}
              testId="select-kpi-workunit"
            />
          </FilterField>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" data-testid="section-kpi-cards">
            <KpiSummaryCard title={t("kpis.oee")} value={summary.avgOee} unit="%" icon={Gauge} color={oeeColor} />
            <KpiSummaryCard title={t("kpis.availability")} value={summary.avgAvailability} unit="%" icon={CheckCircle} color="blue" />
            <KpiSummaryCard title={t("kpis.performance")} value={summary.avgPerformance} unit="%" icon={Activity} color="indigo" />
            <KpiSummaryCard title={t("kpis.quality")} value={summary.avgQuality} unit="%" icon={Shield} color={qualityColor} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className={`${ui.card} p-5`}>
              <div className={ui.cardHeaderSub + " mb-1"}>{t("kpis.totalProduction")}</div>
              <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{(summary.totalProduction || 0).toLocaleString()}</div>
              <div className="text-xs text-slate-400 dark:text-slate-500 mt-1">{summary.daysCount || 0} {t("kpis.days")}</div>
            </div>
            <div className={`${ui.card} p-5`}>
              <div className={ui.cardHeaderSub + " mb-1"}>{t("kpis.totalLosses")}</div>
              <div className="text-2xl font-bold text-red-600 dark:text-red-400">{(summary.totalLosses || 0).toLocaleString()}</div>
              <div className="text-xs text-slate-400 dark:text-slate-500 mt-1">{summary.daysCount || 0} {t("kpis.days")}</div>
            </div>
          </div>

          <div className={`${ui.card} p-6`} data-testid="section-kpi-chart">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">{t("kpis.trend")}</h2>
            {series.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <p className="text-sm text-slate-400 dark:text-slate-500">{t("chart.noData")}</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={series} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#334155" : "#e2e8f0"} />
                  <XAxis dataKey="date" tick={{ fill: isDark ? "#94a3b8" : "#64748b", fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
                  <YAxis domain={[0, 100]} tick={{ fill: isDark ? "#94a3b8" : "#64748b", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: isDark ? "#1e293b" : "#fff", border: `1px solid ${isDark ? "#334155" : "#e2e8f0"}`, borderRadius: 12, fontSize: 12, color: isDark ? "#e2e8f0" : "#1e293b" }} />
                  <Legend wrapperStyle={{ fontSize: 12, color: isDark ? "#94a3b8" : "#64748b" }} />
                  <Line type="monotone" dataKey="oee" name={t("kpis.oee")} stroke={chartColors.oee} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="quality" name={t("kpis.quality")} stroke={chartColors.quality} strokeWidth={2} dot={false} />
                  {series.some((s) => s.performance != null) && (
                    <Line type="monotone" dataKey="performance" name={t("kpis.performance")} stroke={chartColors.performance} strokeWidth={2} dot={false} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default Kpis;
