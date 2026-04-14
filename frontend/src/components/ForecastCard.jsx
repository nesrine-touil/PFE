import { useState } from "react";
import { TrendingUp, TrendingDown, ChevronDown, ChevronUp } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";

function ForecastCard({ forecast, todayProduction }) {
  const [expanded, setExpanded] = useState(false);
  const { t } = useI18n();

  if (!forecast) return null;

  const { forecastForDate, yhat, yhatLower, yhatUpper, confidence } = forecast;
  const pct = confidence != null ? (confidence * 100).toFixed(0) : "--";
  const trendUp = yhat >= (todayProduction || 0);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm dark:shadow-none border border-gray-200 dark:border-slate-800 p-6" data-testid="section-forecast">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">{t("forecast.title")}</h2>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">{t("forecast.predictionFor")} {forecastForDate}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {trendUp ? (
            <TrendingUp className="w-4 h-4 text-green-500" data-testid="icon-trend-up" />
          ) : (
            <TrendingDown className="w-4 h-4 text-red-500" data-testid="icon-trend-down" />
          )}
          <span className={`text-sm font-medium ${trendUp ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
            {trendUp ? t("forecast.up") : t("forecast.down")}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-8" data-testid="card-forecast">
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">{t("forecast.expected")}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-slate-100 tracking-tight" data-testid="text-forecast-yhat">
            {yhat != null ? yhat.toLocaleString() : "—"}
          </p>
          <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{t("forecast.units")}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">{t("forecast.range")}</p>
          <p className="text-lg font-semibold text-gray-700 dark:text-slate-300" data-testid="text-forecast-range">
            {yhatLower?.toLocaleString()} &ndash; {yhatUpper?.toLocaleString()}
          </p>
          <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{t("forecast.rangeSub")}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">{t("forecast.confidence")}</p>
          <p
            className={`text-lg font-semibold ${confidence >= 0.8 ? "text-green-600 dark:text-green-400" : confidence >= 0.5 ? "text-orange-600 dark:text-orange-400" : "text-red-600 dark:text-red-400"}`}
            data-testid="text-forecast-confidence"
          >
            {pct}%
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-gray-100 dark:border-slate-800 pt-4">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-400 font-medium hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
          data-testid="button-forecast-explain"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          {t("forecast.explain")}
        </button>
        {expanded && (
          <div className="mt-3 text-sm text-gray-600 dark:text-slate-400 leading-relaxed space-y-2" data-testid="text-forecast-explanation">
            <p>
              La <strong>production prévue</strong> est une estimation basée sur les données historiques
              des 30 derniers jours. Le modèle analyse les tendances et la saisonnalité pour
              prédire la production de demain.
            </p>
            <p>
              L'<strong>intervalle de confiance</strong> indique la fourchette dans laquelle la
              production réelle devrait se situer. Plus l'intervalle est étroit, plus la
              prédiction est précise.
            </p>
            <p>
              Le <strong>pourcentage de confiance</strong> mesure la fiabilité du modèle :
              au-dessus de 80% c'est fiable, entre 50-80% c'est modéré, en dessous de 50%
              les données sont insuffisantes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ForecastCard;
