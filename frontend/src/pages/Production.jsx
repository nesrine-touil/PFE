import { useState, useEffect, useCallback } from "react";
import { Factory, Plus, Pencil, Trash2, Loader2, X, Search } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";
import { fetchProduction, createProduction, updateProduction, deleteProduction, fetchWorkUnits } from "../api/client";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import CalendarPicker from "../components/CalendarPicker";
import WorkUnitCombobox from "../components/WorkUnitCombobox";
import FilterField from "../components/FilterField";
import RefreshIndicator from "../components/RefreshIndicator";
import { ui } from "../components/uiStyles";

const EMPTY_FORM = { date: "", workUnit: "", goodQty: 0, defectsQty: 0, scrapQty: 0, workSeconds: 0, theoreticalSeconds: 0 };
const PAGE_SIZE = 50;

function formatNum(n) {
  return n != null ? n.toLocaleString() : "0";
}

function ProductionModal({ record, onSave, onClose, t }) {
  const isEdit = !!record?._id;
  const [form, setForm] = useState(record ? { ...record } : { ...EMPTY_FORM, date: new Date().toISOString().split("T")[0] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (field, val) => setForm((prev) => ({ ...prev, [field]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        await updateProduction(record._id, form);
      } else {
        await createProduction(form);
      }
      onSave();
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { key: "date", label: t("prod.date"), type: "date" },
    { key: "workUnit", label: t("prod.workUnit"), type: "text" },
    { key: "goodQty", label: t("prod.goodQty"), type: "number" },
    { key: "defectsQty", label: t("prod.defects"), type: "number" },
    { key: "scrapQty", label: t("prod.scrap"), type: "number" },
    { key: "workSeconds", label: t("prod.workTime"), type: "number" },
    { key: "theoreticalSeconds", label: "Theoretical (s)", type: "number" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" data-testid="modal-production">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-200 dark:border-slate-700 w-full max-w-lg mx-4 p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
            {isEdit ? t("prod.editRecord") : t("prod.addRecord")}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-300" data-testid="button-modal-close">
            <X className="w-5 h-5" />
          </button>
        </div>
        {error && (
          <div className="mb-4 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          {fields.map((f) => (
            <div key={f.key}>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">{f.label}</label>
              <input
                type={f.type}
                value={form[f.key] ?? ""}
                onChange={(e) => handleChange(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)}
                className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                required={f.key === "date" || f.key === "workUnit"}
                data-testid={`input-${f.key}`}
              />
            </div>
          ))}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-slate-300 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800" data-testid="button-cancel">
              {t("prod.cancel")}
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50 flex items-center gap-2" data-testid="button-save">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {t("prod.save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Production() {
  const { t } = useI18n();
  const today = new Date().toISOString().split("T")[0];
  const thirtyAgo = new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0];

  const [from, setFrom] = useState(thirtyAgo);
  const [to, setTo] = useState(today);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [records, setRecords] = useState([]);
  const [workUnits, setWorkUnits] = useState([]);
  const [allWorkUnits, setAllWorkUnits] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { from, to, limit: PAGE_SIZE, skip: page * PAGE_SIZE };
      if (selectedUnit) params.workUnit = selectedUnit;
      const res = await fetchProduction(params);
      setRecords(res.records || []);
      setTotal(res.total || 0);
      if (res.workUnits) setWorkUnits(res.workUnits);
    } catch (err) {
      console.error("Load error:", err);
    } finally {
      setLoading(false);
    }
  }, [from, to, selectedUnit, page]);

  // Silent background refresh — no spinner
  const silentRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const params = { from, to, limit: PAGE_SIZE, skip: page * PAGE_SIZE };
      if (selectedUnit) params.workUnit = selectedUnit;
      const res = await fetchProduction(params);
      setRecords(res.records || []);
      setTotal(res.total || 0);
      if (res.workUnits) setWorkUnits(res.workUnits);
    } catch {
      // silent
    } finally {
      setIsRefreshing(false);
    }
  }, [from, to, selectedUnit, page]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    fetchWorkUnits().then((res) => {
      if (res.workUnits) setAllWorkUnits(res.workUnits);
    }).catch(() => {});
  }, []);

  const { lastRefreshed, countdownSecs, triggerRefresh } = useAutoRefresh(silentRefresh);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = () => {
    setModal(null);
    showToast(t("prod.saveSuccess"));
    loadData();
  };

  const handleDelete = async (id) => {
    if (!confirm(t("prod.deleteConfirm"))) return;
    try {
      await deleteProduction(id);
      showToast(t("prod.deleteSuccess"));
      loadData();
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  const filtered = search
    ? records.filter((r) => r.workUnit.toLowerCase().includes(search.toLowerCase()) || r.date.includes(search))
    : records;

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className={ui.page}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={ui.cardHeaderTitle} data-testid="text-production-title">
            {t("prod.title")}
          </h1>
          <p className={ui.cardHeaderSub}>{t("prod.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshIndicator
            lastRefreshed={lastRefreshed}
            countdownSecs={countdownSecs}
            onRefresh={() => triggerRefresh()}
            isRefreshing={isRefreshing}
            compact
          />
          <button
            onClick={() => setModal({ type: "add" })}
            className={ui.btnPrimary}
            data-testid="button-add-record"
          >
            <Plus className="w-4 h-4" />
            {t("prod.addRecord")}
          </button>
        </div>
      </div>

      <div className={ui.filterBar}>
        <div className={ui.filterRow}>
          <FilterField label={t("prod.from")}>
            <CalendarPicker value={from} onChange={(v) => { setFrom(v); setPage(0); }} testId="input-from" />
          </FilterField>
          <FilterField label={t("prod.to")}>
            <CalendarPicker value={to} onChange={(v) => { setTo(v); setPage(0); }} testId="input-to" />
          </FilterField>
          <FilterField label={t("filter.allUnits").split(" ").pop()}>
            <WorkUnitCombobox
              workUnits={allWorkUnits.length > 0 ? allWorkUnits : workUnits}
              value={selectedUnit || ""}
              onChange={(v) => { setSelectedUnit(v === "All" ? "" : v); setPage(0); }}
              testId="select-workunit"
            />
          </FilterField>
          <FilterField label={t("table.search")} className="ml-auto max-w-[220px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("table.search")}
                className={ui.input + " !pl-9"}
                data-testid="input-search"
              />
            </div>
          </FilterField>
        </div>
      </div>

      <div className={`${ui.card} overflow-hidden`}>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Factory className="w-10 h-10 text-slate-300 dark:text-slate-600" />
            <p className="text-sm text-gray-400 dark:text-slate-500">{t("prod.noData")}</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="table-production">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.date")}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.workUnit")}</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.goodQty")}</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.defects")}</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.scrap")}</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.total")}</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.yield")}</th>
                    <th className="text-center px-4 py-3 font-medium text-gray-600 dark:text-slate-400">{t("prod.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r._id} className="border-b border-gray-100 dark:border-slate-800/50 hover:bg-gray-50 dark:hover:bg-slate-800/30 transition-colors" data-testid={`row-production-${r._id}`}>
                      <td className="px-4 py-3 text-gray-900 dark:text-slate-100 font-mono text-xs">{r.date}</td>
                      <td className="px-4 py-3 text-gray-900 dark:text-slate-100 font-medium">{r.workUnit}</td>
                      <td className="px-4 py-3 text-right text-green-700 dark:text-green-400 font-medium">{formatNum(r.goodQty)}</td>
                      <td className="px-4 py-3 text-right text-orange-600 dark:text-orange-400">{formatNum(r.defectsQty)}</td>
                      <td className="px-4 py-3 text-right text-red-600 dark:text-red-400">{formatNum(r.scrapQty)}</td>
                      <td className="px-4 py-3 text-right text-gray-900 dark:text-slate-100 font-semibold">{formatNum(r.productionTotal)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${r.yieldPct >= 98 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : r.yieldPct >= 90 ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>
                          {r.yieldPct}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => setModal({ type: "edit", record: r })} className="p-1.5 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors" data-testid={`button-edit-${r._id}`}>
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(r._id)} className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors" data-testid={`button-delete-${r._id}`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-slate-800">
                <span className="text-xs text-gray-500 dark:text-slate-400">
                  {t("table.page")} {page + 1} / {totalPages} ({total} total)
                </span>
                <div className="flex gap-2">
                  <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="px-3 py-1 text-xs border border-gray-300 dark:border-slate-700 rounded-lg disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-600 dark:text-slate-300" data-testid="button-prev">
                    {t("table.prev")}
                  </button>
                  <button onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1} className="px-3 py-1 text-xs border border-gray-300 dark:border-slate-700 rounded-lg disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-600 dark:text-slate-300" data-testid="button-next">
                    {t("table.next")}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {modal && (
        <ProductionModal
          record={modal.type === "edit" ? modal.record : null}
          onSave={handleSave}
          onClose={() => setModal(null)}
          t={t}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-green-600 text-white text-sm font-medium rounded-xl shadow-lg animate-[fadeIn_0.2s]" data-testid="toast-message">
          {toast}
        </div>
      )}
    </div>
  );
}

export default Production;
