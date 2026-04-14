import { useState, useEffect, useCallback } from "react";
import { Settings, Save, Plus, Trash2, Loader2, CheckCircle, AlertTriangle, BrainCircuit, RefreshCw, Database } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";

const DEFAULT_SETTINGS = {
  globalObjective: 0,
  objectivesByWorkUnit: [],
  thresholds: {
    rendementWarning: 85,
    rendementCritical: 70,
    pertesWarning: 10,
    pertesCritical: 20,
  },
  forecastEnabled: true,
};

function SettingsPage() {
  const { t } = useI18n();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const token = localStorage.getItem("jetty-token");
        const res = await fetch("/api/settings", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const json = await res.json();
        if (json.ok && json.settings) {
          setSettings({
            globalObjective: json.settings.globalObjective ?? 0,
            objectivesByWorkUnit: json.settings.objectivesByWorkUnit ?? [],
            thresholds: {
              rendementWarning: json.settings.thresholds?.rendementWarning ?? 85,
              rendementCritical: json.settings.thresholds?.rendementCritical ?? 70,
              pertesWarning: json.settings.thresholds?.pertesWarning ?? 10,
              pertesCritical: json.settings.thresholds?.pertesCritical ?? 20,
            },
            forecastEnabled: json.settings.forecastEnabled ?? true,
          });
        }
      } catch (err) {
        console.error("Settings load error:", err);
        showToast(t("settings.loadError"), "error");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [showToast, t]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem("jetty-token");
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (json.ok) {
        showToast(t("settings.saved"), "success");
      } else {
        showToast(json.error || t("settings.saveError"), "error");
      }
    } catch (err) {
      console.error("Settings save error:", err);
      showToast(t("settings.saveError"), "error");
    } finally {
      setSaving(false);
    }
  };

  const updateThreshold = (key, value) => {
    setSettings((s) => ({
      ...s,
      thresholds: { ...s.thresholds, [key]: value === "" ? "" : Number(value) },
    }));
  };

  const addWorkUnitRow = () => {
    setSettings((s) => ({
      ...s,
      objectivesByWorkUnit: [...s.objectivesByWorkUnit, { workUnit: "", objective: 0 }],
    }));
  };

  const removeWorkUnitRow = (index) => {
    setSettings((s) => ({
      ...s,
      objectivesByWorkUnit: s.objectivesByWorkUnit.filter((_, i) => i !== index),
    }));
  };

  const updateWorkUnitRow = (index, field, value) => {
    setSettings((s) => {
      const updated = [...s.objectivesByWorkUnit];
      updated[index] = { ...updated[index], [field]: field === "objective" ? (value === "" ? "" : Number(value)) : value };
      return { ...s, objectivesByWorkUnit: updated };
    });
  };

  const handleRetrain = () => {
    showToast(t("settings.retrainPending"), "info");
  };

  const [seeding, setSeeding] = useState(false);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const token = localStorage.getItem("jetty-token");
      const res = await fetch("/api/seed-demo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (json.ok) {
        showToast(`${t("settings.seedSuccess")} (${json.inserted} inserted, ${json.modified} updated)`, "success");
      } else {
        showToast(json.error || t("settings.seedError"), "error");
      }
    } catch (err) {
      console.error("Seed error:", err);
      showToast(t("settings.seedError"), "error");
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96" data-testid="settings-loading">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  const inputClasses = "w-full border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100 tracking-tight" data-testid="text-settings-title">
            {t("settings.title")}
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">{t("settings.subtitle")}</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors"
          data-testid="button-save-settings"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? t("settings.saving") : t("settings.save")}
        </button>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${
            toast.type === "success" ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400" :
            toast.type === "error" ? "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400" :
            "bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400"
          }`}
          data-testid="settings-toast"
        >
          {toast.type === "success" ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> :
           toast.type === "error" ? <AlertTriangle className="w-4 h-4 flex-shrink-0" /> :
           <BrainCircuit className="w-4 h-4 flex-shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm dark:shadow-none border border-gray-200 dark:border-slate-800 p-6" data-testid="section-objectives">
        <div className="flex items-center gap-2 mb-5">
          <Settings className="w-5 h-5 text-indigo-500" />
          <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">{t("settings.objectives")}</h2>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">{t("settings.globalObjective")}</label>
            <input
              type="number"
              min="0"
              value={settings.globalObjective}
              onChange={(e) => setSettings((s) => ({ ...s, globalObjective: e.target.value === "" ? "" : Number(e.target.value) }))}
              className={`${inputClasses} max-w-xs`}
              data-testid="input-global-objective"
            />
            <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{t("settings.globalObjectiveHelp")}</p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700 dark:text-slate-300">{t("settings.perUnitObjectives")}</label>
              <button
                onClick={addWorkUnitRow}
                className="flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                data-testid="button-add-workunit"
              >
                <Plus className="w-3.5 h-3.5" />
                {t("settings.addUnit")}
              </button>
            </div>

            {settings.objectivesByWorkUnit.length === 0 ? (
              <p className="text-xs text-gray-400 dark:text-slate-500 italic py-2">{t("settings.noUnitsConfigured")}</p>
            ) : (
              <div className="space-y-2">
                {settings.objectivesByWorkUnit.map((row, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <input
                      type="text"
                      value={row.workUnit}
                      onChange={(e) => updateWorkUnitRow(i, "workUnit", e.target.value)}
                      placeholder={t("settings.unitName")}
                      className={`flex-1 ${inputClasses}`}
                      data-testid={`input-workunit-name-${i}`}
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.objective}
                      onChange={(e) => updateWorkUnitRow(i, "objective", e.target.value)}
                      placeholder="0"
                      className={`w-28 ${inputClasses}`}
                      data-testid={`input-workunit-objective-${i}`}
                    />
                    <button
                      onClick={() => removeWorkUnitRow(i)}
                      className="p-2 text-gray-400 dark:text-slate-500 hover:text-red-500 transition-colors"
                      data-testid={`button-remove-workunit-${i}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm dark:shadow-none border border-gray-200 dark:border-slate-800 p-6" data-testid="section-thresholds">
        <div className="flex items-center gap-2 mb-5">
          <AlertTriangle className="w-5 h-5 text-orange-500" />
          <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">{t("settings.thresholds")}</h2>
        </div>

        <p className="text-xs text-gray-500 dark:text-slate-400 mb-4 leading-relaxed">{t("settings.thresholdsHelp")}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
              {t("settings.rendementWarning")}
              <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-orange-400"></span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="100"
                value={settings.thresholds.rendementWarning}
                onChange={(e) => updateThreshold("rendementWarning", e.target.value)}
                className={inputClasses}
                data-testid="input-rendement-warning"
              />
              <span className="text-sm text-gray-400 dark:text-slate-500">%</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
              {t("settings.rendementCritical")}
              <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-red-500"></span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="100"
                value={settings.thresholds.rendementCritical}
                onChange={(e) => updateThreshold("rendementCritical", e.target.value)}
                className={inputClasses}
                data-testid="input-rendement-critical"
              />
              <span className="text-sm text-gray-400 dark:text-slate-500">%</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
              {t("settings.pertesWarning")}
              <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-orange-400"></span>
            </label>
            <input
              type="number"
              min="0"
              value={settings.thresholds.pertesWarning}
              onChange={(e) => updateThreshold("pertesWarning", e.target.value)}
              className={inputClasses}
              data-testid="input-pertes-warning"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
              {t("settings.pertesCritical")}
              <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-red-500"></span>
            </label>
            <input
              type="number"
              min="0"
              value={settings.thresholds.pertesCritical}
              onChange={(e) => updateThreshold("pertesCritical", e.target.value)}
              className={inputClasses}
              data-testid="input-pertes-critical"
            />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm dark:shadow-none border border-gray-200 dark:border-slate-800 p-6" data-testid="section-forecast">
        <div className="flex items-center gap-2 mb-5">
          <BrainCircuit className="w-5 h-5 text-purple-500" />
          <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">{t("settings.forecastSection")}</h2>
        </div>

        <div className="space-y-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <div
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.forecastEnabled ? "bg-indigo-600" : "bg-gray-300 dark:bg-slate-600"
              }`}
              onClick={() => setSettings((s) => ({ ...s, forecastEnabled: !s.forecastEnabled }))}
              data-testid="toggle-forecast"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.forecastEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </div>
            <span className="text-sm font-medium text-gray-700 dark:text-slate-300">{t("settings.enableForecast")}</span>
          </label>

          <div>
            <button
              onClick={handleRetrain}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-slate-300 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
              data-testid="button-retrain"
            >
              <RefreshCw className="w-4 h-4" />
              {t("settings.retrain")}
            </button>
            <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{t("settings.retrainHelp")}</p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm dark:shadow-none border border-gray-200 dark:border-slate-800 p-6" data-testid="section-seed-data">
        <div className="flex items-center gap-2 mb-5">
          <Database className="w-5 h-5 text-emerald-500" />
          <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">{t("settings.seedData")}</h2>
        </div>

        <p className="text-xs text-gray-500 dark:text-slate-400 mb-4 leading-relaxed">{t("settings.seedDataHelp")}</p>

        <button
          onClick={handleSeedDemo}
          disabled={seeding}
          className="flex items-center gap-2 px-4 py-2.5 border border-emerald-300 dark:border-emerald-700 text-sm font-medium text-emerald-700 dark:text-emerald-400 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-900/20 disabled:opacity-50 transition-colors"
          data-testid="button-seed-demo"
        >
          {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
          {seeding ? t("settings.seeding") : t("settings.seedButton")}
        </button>
      </div>
    </div>
  );
}

export default SettingsPage;
