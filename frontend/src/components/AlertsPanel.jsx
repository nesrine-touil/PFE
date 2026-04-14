import { useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";

const levelStyles = {
  red: "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20",
  orange: "border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-900/20",
};

const badgeStyles = {
  red: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400",
  orange: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400",
};

const badgeDot = {
  red: "bg-red-500",
  orange: "bg-orange-500",
};

function AlertsPanel({ alerts }) {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState([]);

  const items = (alerts || []).filter((a) => !dismissed.includes(a._id || a.message));

  function dismiss(alert) {
    setDismissed((prev) => [...prev, alert._id || alert.message]);
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm dark:shadow-none border border-gray-200 dark:border-slate-800 p-5" data-testid="alerts-panel">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100 uppercase tracking-wider mb-3" data-testid="text-alerts-title">
        {t("alerts.title")}
      </h3>

      {items.length === 0 && (
        <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400" data-testid="text-no-alerts">
          <CheckCircle2 className="w-4 h-4" />
          {t("alerts.noAlerts")}
        </div>
      )}

      <div className="space-y-2">
        {items.map((alert, idx) => {
          const level = alert.level || "orange";
          const key = alert._id || `alert-${idx}`;

          return (
            <div
              key={key}
              className={`flex items-start gap-3 rounded-xl border p-3 ${levelStyles[level] || levelStyles.orange}`}
              data-testid={`alert-${key}`}
            >
              <AlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${level === "red" ? "text-red-500" : "text-orange-500"}`} />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badgeStyles[level] || badgeStyles.orange}`}
                    data-testid={`badge-alert-level-${key}`}
                  >
                    <span className={`inline-block h-1.5 w-1.5 rounded-full ${badgeDot[level] || badgeDot.orange}`} />
                    {level === "red" ? "Critical" : "Warning"}
                  </span>
                  {alert.type && (
                    <span className="text-xs text-gray-400 dark:text-slate-500">{alert.type}</span>
                  )}
                  {alert.workUnit && (
                    <span className="text-xs font-medium text-gray-600 dark:text-slate-300">{alert.workUnit}</span>
                  )}
                </div>
                <p className="text-sm font-medium text-gray-900 dark:text-slate-100">{alert.message}</p>
              </div>
              <button
                onClick={() => dismiss(alert)}
                className="flex-shrink-0 p-1 rounded-lg hover:bg-white/60 dark:hover:bg-slate-700/60 transition-colors"
                title={t("alerts.resolve")}
                data-testid={`button-dismiss-${key}`}
              >
                <X className="w-3.5 h-3.5 text-gray-400 dark:text-slate-500" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default AlertsPanel;
