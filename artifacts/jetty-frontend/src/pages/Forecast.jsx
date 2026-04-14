import { useState, useEffect, useCallback } from "react";
import { TrendingUp, Loader2, Brain } from "lucide-react";
import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area } from "recharts";
import { useI18n } from "../i18n/I18nProvider";
import { fetchForecast, fetchWorkUnits } from "../api/client";
import { useTheme } from "../hooks/useTheme";
import CalendarPicker from "../components/CalendarPicker";
import WorkUnitCombobox from "../components/WorkUnitCombobox";
import FilterField from "../components/FilterField";
import { ui } from "../components/uiStyles";

function ConfidenceBadge({ value }) {
  const color = value >= 80 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
    : value >= 60 ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
    : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${color}`}>{value}%</span>;
}

function Forecast() {
  const { t } = useI18n();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const today = new Date().toISOString().split("T")[0];

  const [baseDate, setBaseDate] = useState(today);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [allWorkUnits, setAllWorkUnits] = useState([]);
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWorkUnits().then((res) => {
      if (res.workUnits) setAllWorkUnits(res.workUnits);
    }).catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { date: baseDate, days };
      if (selectedUnit) params.workUnit = selectedUnit;
      const res = await fetchForecast(params);
      setData(res);
    } catch (err) {
      console.error("Forecast load error:", err);
    } finally {
      setLoading(false);
    }
  }, [baseDate, selectedUnit, days]);

  useEffect(() => { loadData(); }, [loadData]);

  const forecasts = data?.forecasts || [];
  const history = data?.history || [];
  const workUnits = data?.workUnits || [];

  const aggregatedForecasts = {};
  for (const f of forecasts) {
    if (!aggregatedForecasts[f.forecastForDate]) {
      aggregatedForecasts[f.forecastForDate] = { date: f.forecastForDate, yhat: 0, yhatLower: 0, yhatUpper: 0, count: 0, confidenceSum: 0 };
    }
    const agg = aggregatedForecasts[f.forecastForDate];
    agg.yhat += f.yhat || 0;
    agg.yhatLower += f.yhatLower || 0;
    agg.yhatUpper += f.yhatUpper || 0;
    agg.count += 1;
    agg.confidenceSum += f.confidence || 0;
  }
  const forecastSeries = Object.values(aggregatedForecasts).sort((a, b) => a.date.localeCompare(b.date));

  const chartData = [
    ...history.map((h) => ({ date: h.date, actual: h.productionTotal })),
    ...forecastSeries.map((f) => ({
      date: f.date,
      forecast: Math.round(f.yhat),
      lower: Math.round(f.yhatLower),
      upper: Math.round(f.yhatUpper),
      range: [Math.round(f.yhatLower), Math.round(f.yhatUpper)],
    })),
  ];

  const uniqueForecasts = [];
  const seenDates = new Set();
  for (const f of forecasts) {
    const key = f.forecastForDate + "|" + f.workUnit;
    if (!seenDates.has(key)) {
      seenDates.add(key);
      uniqueForecasts.push(f);
    }
  }

  const totalForecast = forecastSeries.reduce((a, f) => a + f.yhat, 0);
  const avgConfidence = forecastSeries.length > 0
    ? Math.round(forecastSeries.reduce((a, f) => a + (f.count > 0 ? f.confidenceSum / f.count : 0), 0) / forecastSeries.length)
    : 0;

  return (
    <div className={ui.page}>
      <div>
        <h1 className={ui.cardHeaderTitle} data-testid="text-forecast-title">
          {t("fc.title")}
        </h1>
        <p className={ui.cardHeaderSub}>{t("fc.subtitle")}</p>
      </div>

      <div className={ui.filterBar}>
        <div className={ui.filterRow}>
          <FilterField label={t("prod.date")}>
            <CalendarPicker value={baseDate} onChange={setBaseDate} testId="input-forecast-date" />
          </FilterField>
          <FilterField label={t("filter.allUnits").split(" ").pop()}>
            <WorkUnitCombobox
              workUnits={allWorkUnits.length > 0 ? allWorkUnits : workUnits}
              value={selectedUnit || ""}
              onChange={(v) => setSelectedUnit(v === "All" ? "" : v)}
              testId="select-forecast-workunit"
            />
          </FilterField>
          <FilterField label={t("fc.days")} className="max-w-[140px]">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className={ui.select}
              data-testid="select-forecast-days"
            >
              <option value={3}>3</option>
              <option value={7}>7</option>
              <option value={14}>14</option>
            </select>
          </FilterField>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
        </div>
      ) : forecasts.length === 0 ? (
        <div className={`${ui.card} p-12 flex flex-col items-center justify-center gap-4`}>
          <TrendingUp className="w-12 h-12 text-slate-300 dark:text-slate-600" />
          <p className="text-sm text-slate-400 dark:text-slate-500">{t("fc.noData")}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5" data-testid="section-forecast-summary">
            <div className={`${ui.card} p-5`}>
              <div className="flex items-center gap-2 mb-2">
                <Brain className="w-4 h-4 text-indigo-500" />
                <span className={ui.cardHeaderSub + " !mt-0"}>{t("fc.predicted")}</span>
              </div>
              <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">{Math.round(totalForecast).toLocaleString()}</div>
              <div className="text-xs text-slate-400 dark:text-slate-500 mt-1">{days} {t("kpis.days")}</div>
            </div>
            <div className={`${ui.card} p-5`}>
              <div className={ui.cardHeaderSub + " mb-2 !mt-0"}>{t("fc.confidence")}</div>
              <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">{avgConfidence}%</div>
              <div className="mt-2"><ConfidenceBadge value={avgConfidence} /></div>
            </div>
            <div className={`${ui.card} p-5`}>
              <div className={ui.cardHeaderSub + " mb-2 !mt-0"}>{t("fc.model")}</div>
              <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{forecasts[0]?.modelVersion || "N/A"}</div>
              <div className="text-xs text-slate-400 dark:text-slate-500 mt-1">{forecasts[0]?.source || ""}</div>
            </div>
          </div>

          <div className={`${ui.card} p-6`} data-testid="section-forecast-chart">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">{t("fc.historyVsForecast")}</h2>
            <ResponsiveContainer width="100%" height={360}>
              <ComposedChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#334155" : "#e2e8f0"} />
                <XAxis dataKey="date" tick={{ fill: isDark ? "#94a3b8" : "#64748b", fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fill: isDark ? "#94a3b8" : "#64748b", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: isDark ? "#1e293b" : "#fff", border: `1px solid ${isDark ? "#334155" : "#e2e8f0"}`, borderRadius: 12, fontSize: 12, color: isDark ? "#e2e8f0" : "#1e293b" }} />
                <Legend wrapperStyle={{ fontSize: 12, color: isDark ? "#94a3b8" : "#64748b" }} />
                <Area type="monotone" dataKey="range" name={`${t("fc.lower")} - ${t("fc.upper")}`} fill={isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.1)"} stroke="none" />
                <Line type="monotone" dataKey="actual" name="Historique" stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} />
                <Line type="monotone" dataKey="forecast" name={t("fc.predicted")} stroke="#6366f1" strokeWidth={2} strokeDasharray="6 3" dot={{ r: 3, fill: "#6366f1" }} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className={`${ui.card} overflow-hidden`} data-testid="section-forecast-table">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                    <th className="text-left px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{t("prod.date")}</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{t("fc.workUnit")}</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{t("fc.predicted")}</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{t("fc.lower")}</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{t("fc.upper")}</th>
                    <th className="text-center px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{t("fc.confidence")}</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{t("fc.model")}</th>
                  </tr>
                </thead>
                <tbody>
                  {uniqueForecasts.map((f, i) => (
                    <tr key={i} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3 text-slate-900 dark:text-slate-100 font-mono text-xs">{f.forecastForDate}</td>
                      <td className="px-4 py-3 text-slate-900 dark:text-slate-100 font-medium">{f.workUnit}</td>
                      <td className="px-4 py-3 text-right text-indigo-600 dark:text-indigo-400 font-semibold">{Math.round(f.yhat).toLocaleString()}</td>
                      <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400">{Math.round(f.yhatLower).toLocaleString()}</td>
                      <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400">{Math.round(f.yhatUpper).toLocaleString()}</td>
                      <td className="px-4 py-3 text-center">{f.confidence ? <ConfidenceBadge value={f.confidence} /> : "--"}</td>
                      <td className="px-4 py-3 text-xs text-slate-400 dark:text-slate-500">{f.modelVersion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default Forecast;
