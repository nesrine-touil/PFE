import { RefreshCw, Clock } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";

function fmtTime(date) {
  if (!date) return null;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function fmtCountdown(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * RefreshIndicator
 * Shows last-refreshed time + countdown to next auto-refresh.
 * Props:
 *   lastRefreshed   Date | null
 *   countdownSecs   number
 *   onRefresh       () => void
 *   isRefreshing    boolean
 *   compact         boolean — hide pill, only show button
 */
function RefreshIndicator({ lastRefreshed, countdownSecs, onRefresh, isRefreshing = false, compact = false }) {
  const { t } = useI18n();
  const isNearRefresh = countdownSecs <= 30;

  return (
    <div className="flex items-center gap-2" data-testid="refresh-indicator">
      <button
        onClick={onRefresh}
        disabled={isRefreshing}
        className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-gray-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap"
        title={t("filter.refresh")}
        data-testid="button-refresh"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-indigo-500" : "text-gray-400 dark:text-slate-500"}`} />
        <span>{t("filter.refresh")}</span>
      </button>

      {!compact && (
        <div
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs border select-none transition-colors ${
            isNearRefresh
              ? "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400"
              : "bg-gray-50 dark:bg-slate-800/60 border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400"
          }`}
          data-testid="refresh-status-pill"
          title={`${t("filter.nextIn")} ${fmtCountdown(countdownSecs)}`}
        >
          <Clock className="w-3 h-3 flex-shrink-0" />
          {lastRefreshed ? (
            <span>
              <span className="font-medium">{fmtTime(lastRefreshed)}</span>
              <span className="mx-1 opacity-40">·</span>
              <span className={isNearRefresh ? "font-semibold" : ""}>{fmtCountdown(countdownSecs)}</span>
            </span>
          ) : (
            <span>{fmtCountdown(countdownSecs)}</span>
          )}
        </div>
      )}
    </div>
  );
}

export default RefreshIndicator;
