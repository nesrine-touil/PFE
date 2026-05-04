import { useState, useCallback, useRef, useEffect } from "react";
import { Factory, Target, Gauge, Trash2, Loader2, AlertCircle, FileSpreadsheet, FileText } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";
import { fetchDashboard, fetchAlerts, downloadExport, fetchWorkUnits } from "../api/client";
import FilterBar from "../components/FilterBar";
import KpiCard from "../components/KpiCard";
import ProductionLineChart from "../components/ProductionLineChart";
import ForecastCard from "../components/ForecastCard";
import AlertsPanel from "../components/AlertsPanel";
import WorkUnitTable from "../components/WorkUnitTable";
import RefreshIndicator from "../components/RefreshIndicator";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { ui } from "../components/uiStyles";

const FALLBACK = {
  date: new Date().toISOString().split("T")[0],
  totals: { goodQty: 0, defectsQty: 0, scrapQty: 0, productionTotal: 0 },
  byWorkUnit: [],
  series: [],
  forecast: null,
};

const DEFAULT_THRESHOLDS = {
  rendementWarning: 85,
  rendementCritical: 70,
  pertesWarning: 10,
  pertesCritical: 20,
};

function Dashboard() {
  const { t } = useI18n();
  const today = new Date().toISOString().split("T")[0];
  const [date, setDate] = useState(today);
  const [selectedUnit, setSelectedUnit] = useState("All");
  const [rangeLen, setRangeLen] = useState(30);

  const [data, setData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);
  const [allWorkUnits, setAllWorkUnits] = useState([]);

  const chartRef = useRef(null);
  const dateRef = useRef(date);
  useEffect(() => { dateRef.current = date; }, [date]);

  useEffect(() => {
    async function loadSettings() {
      try {
        const token = localStorage.getItem("jetty-token");
        const res = await fetch("/api/settings", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const json = await res.json();
        if (json.ok && json.settings?.thresholds) {
          setThresholds((prev) => ({ ...prev, ...json.settings.thresholds }));
        }
      } catch (err) {
        console.warn("Settings fetch failed, using default thresholds:", err.message);
      }
    }
    loadSettings();
  }, []);

  // Full load (shows spinner — used on initial load and date change)
  const loadData = useCallback(async (d) => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, alertsRes] = await Promise.allSettled([
        fetchDashboard(d),
        fetchAlerts(d),
      ]);
      if (dashRes.status === "fulfilled") {
        setData(dashRes.value);
      } else {
        console.error("Dashboard fetch failed:", dashRes.reason);
        setError(dashRes.reason?.message || "Failed to load dashboard data");
        setData(FALLBACK);
      }
      if (alertsRes.status === "fulfilled") {
        setAlerts(alertsRes.value.alerts || []);
      } else {
        setAlerts([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Silent refresh (no spinner — used by auto-refresh, keeps current data visible)
  const silentRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const d = dateRef.current;
      const [dashRes, alertsRes] = await Promise.allSettled([
        fetchDashboard(d),
        fetchAlerts(d),
      ]);
      if (dashRes.status === "fulfilled") setData(dashRes.value);
      if (alertsRes.status === "fulfilled") setAlerts(alertsRes.value.alerts || []);
    } catch {
      // silent — don't surface errors on background refresh
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(date);
  }, [date, loadData]);

  useEffect(() => {
    fetchWorkUnits().then((res) => {
      if (res.workUnits) setAllWorkUnits(res.workUnits);
    }).catch(() => {});
  }, []);

  // Auto-refresh every 5 minutes (silent)
  const { lastRefreshed, countdownSecs, triggerRefresh } = useAutoRefresh(silentRefresh);

  const dashboard = data || FALLBACK;
  const workUnitNames = allWorkUnits.length > 0 ? allWorkUnits : dashboard.byWorkUnit.map((w) => w.workUnit);
  const totals = dashboard.totals || FALLBACK.totals;

  const filteredTotals =
    selectedUnit === "All"
      ? totals
      : (() => {
          const wu = dashboard.byWorkUnit.find((w) => w.workUnit === selectedUnit);
          if (!wu) return totals;
          return {
            goodQty: wu.goodQty ?? 0,
            defectsQty: wu.defectsQty ?? 0,
            scrapQty: wu.scrapQty ?? 0,
            productionTotal: wu.productionTotal ?? 0,
          };
        })();

  const filteredTable =
    selectedUnit === "All"
      ? dashboard.byWorkUnit
      : dashboard.byWorkUnit.filter((w) => w.workUnit === selectedUnit);

  const filteredAlerts =
    selectedUnit === "All"
      ? alerts
      : alerts.filter((a) => a.workUnit === selectedUnit);

  const chartData = (dashboard.series || []).slice(-rangeLen);
  const sparkData = (dashboard.series || []).slice(-14);

  const yesterdayProd = dashboard.series && dashboard.series.length >= 2
    ? dashboard.series[dashboard.series.length - 2].productionTotal
    : null;
  const prodDelta = yesterdayProd != null ? filteredTotals.productionTotal - yesterdayProd : null;

  const chartNote = selectedUnit !== "All" ? t("chart.allUnitsNote") : null;

  const handleRowClick = useCallback((unitName) => {
    setSelectedUnit(unitName);
    if (chartRef.current) {
      chartRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  // Manual refresh: reset state + trigger auto-refresh cycle reset
  const handleRefresh = useCallback(() => {
    setSelectedUnit("All");
    setRangeLen(30);
    triggerRefresh();
  }, [triggerRefresh]);

  const handleDateChange = useCallback((newDate) => {
    setDate(newDate);
    setSelectedUnit("All");
  }, []);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-96" data-testid="loading-state">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          <p className={ui.cardHeaderSub}>{t("dashboard.subtitle")}...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={ui.page}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={ui.cardHeaderTitle} data-testid="text-dashboard-title">
            {t("dashboard.title")}
          </h1>
          <p className={ui.cardHeaderSub}>{t("dashboard.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          {loading && (
            <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" data-testid="loading-inline" />
          )}
          <button
            onClick={() => downloadExport("excel", date)}
            className={ui.btnSuccess}
            data-testid="button-export-excel"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {t("export.excel")}
          </button>
          <button
            onClick={() => downloadExport("pdf", date)}
            className={ui.btnDanger}
            data-testid="button-export-pdf"
          >
            <FileText className="w-4 h-4" />
            {t("export.pdf")}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 text-sm text-red-700 dark:text-red-400" data-testid="error-state">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <FilterBar
        date={date}
        onDateChange={handleDateChange}
        workUnits={workUnitNames}
        selectedUnit={selectedUnit}
        onUnitChange={setSelectedUnit}
        onQuickRange={setRangeLen}
        refreshNode={
          <RefreshIndicator
            lastRefreshed={lastRefreshed}
            countdownSecs={countdownSecs}
            onRefresh={handleRefresh}
            isRefreshing={isRefreshing}
          />
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" data-testid="section-kpis">
        <KpiCard
          title={t("kpi.productionToday")}
          value={filteredTotals.productionTotal}
          icon={Factory}
          color="indigo"
          delta={prodDelta}
          sparkData={sparkData}
        />
        <KpiCard
          title={t("kpi.objective")}
          value={filteredTotals.goodQty ?? 0}
          subtitle={filteredTotals.productionTotal > 0
            ? `${((filteredTotals.goodQty / filteredTotals.productionTotal) * 100).toFixed(1)}% ${t("kpi.achieved")}`
            : null}
          icon={Target}
          color={filteredTotals.goodQty >= filteredTotals.productionTotal ? "green" : "orange"}
          sparkData={sparkData}
        />
        <KpiCard
          title={t("kpi.losses")}
          value={filteredTotals.defectsQty + filteredTotals.scrapQty}
          subtitle={`${filteredTotals.defectsQty} defects + ${filteredTotals.scrapQty} scrap`}
          icon={Trash2}
          color={(filteredTotals.defectsQty + filteredTotals.scrapQty) <= thresholds.pertesWarning ? "green" : (filteredTotals.defectsQty + filteredTotals.scrapQty) <= thresholds.pertesCritical ? "orange" : "red"}
        />
        <KpiCard
          title={t("kpi.rendement")}
          value={filteredTotals.productionTotal > 0
            ? `${((filteredTotals.goodQty / filteredTotals.productionTotal) * 100).toFixed(1)}%`
            : "\u2014"}
          icon={Gauge}
          color={(() => {
            if (filteredTotals.productionTotal <= 0) return "orange";
            const yieldPct = (filteredTotals.goodQty / filteredTotals.productionTotal) * 100;
            if (yieldPct >= thresholds.rendementWarning) return "green";
            if (yieldPct >= thresholds.rendementCritical) return "orange";
            return "red";
          })()}
        />
      </div>

      <AlertsPanel alerts={filteredAlerts} />

      <div ref={chartRef} className={`${ui.card} p-6`} data-testid="section-chart-wrapper">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
          {t("table.production")} &mdash; {rangeLen === 7 ? t("chart.last7") : t("chart.last30")}
        </h2>
        <ProductionLineChart data={chartData} note={chartNote} />
      </div>

      {dashboard.forecast && (
        <ForecastCard forecast={dashboard.forecast} todayProduction={filteredTotals.productionTotal} />
      )}

      <WorkUnitTable data={filteredTable} onRowClick={handleRowClick} />
    </div>
  );
}

export default Dashboard;
