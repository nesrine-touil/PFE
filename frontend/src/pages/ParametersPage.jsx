import { useState, useEffect, useCallback } from "react";
import {
  SlidersHorizontal, Plus, Pencil, Trash2, Save, X,
  Loader2, CheckCircle, AlertTriangle, Search, Tag
} from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";

const API = (path, opts = {}) => {
  const token = localStorage.getItem("jetty-token");
  return fetch(path, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {}),
    },
  }).then((r) => r.json());
};

const EMPTY_FORM = { name: "", label: "", value1: "", value2: "", unit: "", category: "general" };

function Toast({ toast }) {
  if (!toast) return null;
  const colors = {
    success: "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400",
    error: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400",
    info: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400",
  };
  return (
    <div className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm border ${colors[toast.type] || colors.info}`}>
      {toast.type === "success" ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
      <span>{toast.message}</span>
    </div>
  );
}

function ParameterForm({ initial, onSave, onCancel, saving }) {
  const { t } = useI18n();
  const [form, setForm] = useState(initial || EMPTY_FORM);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const inputCls = "w-full border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-indigo-200 dark:border-indigo-800 shadow-md p-5 space-y-4">
      <h3 className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide">
        {initial?._id ? t("params.editParam") : t("params.newParam")}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">{t("params.name")} *</label>
          <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="ex: TEMP_MAX" className={inputCls} data-testid="input-param-name" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">{t("params.label")}</label>
          <input value={form.label} onChange={(e) => set("label", e.target.value)} placeholder={t("params.labelPlaceholder")} className={inputCls} data-testid="input-param-label" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
            {t("params.value1")} <span className="text-indigo-400">(v1)</span>
          </label>
          <input value={form.value1} onChange={(e) => set("value1", e.target.value)} placeholder="ex: 80" className={inputCls} data-testid="input-param-value1" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
            {t("params.value2")} <span className="text-purple-400">(v2)</span>
          </label>
          <input value={form.value2} onChange={(e) => set("value2", e.target.value)} placeholder="ex: 100" className={inputCls} data-testid="input-param-value2" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">{t("params.unit")}</label>
          <input value={form.unit} onChange={(e) => set("unit", e.target.value)} placeholder="ex: °C, %, bar" className={inputCls} data-testid="input-param-unit" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">{t("params.category")}</label>
          <input value={form.category} onChange={(e) => set("category", e.target.value)} placeholder="ex: general, machine, qualité" className={inputCls} data-testid="input-param-category" />
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={() => onSave(form)}
          disabled={saving || !form.name.trim()}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors"
          data-testid="button-save-param"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? t("params.saving") : t("params.save")}
        </button>
        <button
          onClick={onCancel}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-slate-700 text-sm text-gray-700 dark:text-slate-300 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
          data-testid="button-cancel-param"
        >
          <X className="w-4 h-4" />
          {t("params.cancel")}
        </button>
      </div>
    </div>
  );
}

function ParametersPage() {
  const { t } = useI18n();
  const [params, setParams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const json = await API("/api/parameters");
      if (json.ok) setParams(json.parameters || []);
      else showToast(json.error || t("params.loadError"), "error");
    } catch {
      showToast(t("params.loadError"), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (form) => {
    setSaving(true);
    try {
      const isEdit = Boolean(editing?._id);
      const json = await API(
        isEdit ? `/api/parameters/${editing._id}` : "/api/parameters",
        { method: isEdit ? "PUT" : "POST", body: JSON.stringify(form) }
      );
      if (json.ok) {
        showToast(isEdit ? t("params.updated") : t("params.created"), "success");
        setShowForm(false);
        setEditing(null);
        await load();
      } else {
        showToast(json.error || t("params.saveError"), "error");
      }
    } catch {
      showToast(t("params.saveError"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const json = await API(`/api/parameters/${id}`, { method: "DELETE" });
      if (json.ok) {
        showToast(t("params.deleted"), "success");
        setDeleteConfirm(null);
        await load();
      } else {
        showToast(json.error || t("params.deleteError"), "error");
      }
    } catch {
      showToast(t("params.deleteError"), "error");
    }
  };

  const openEdit = (p) => {
    setEditing(p);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const filtered = params.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.label || "").toLowerCase().includes(search.toLowerCase()) ||
      (p.category || "").toLowerCase().includes(search.toLowerCase())
  );

  const grouped = filtered.reduce((acc, p) => {
    const cat = p.category || "general";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(p);
    return acc;
  }, {});

  const inputCls = "border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100 tracking-tight" data-testid="text-params-title">
            {t("params.title")}
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">{t("params.subtitle")}</p>
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition-colors"
          data-testid="button-add-param"
        >
          <Plus className="w-4 h-4" />
          {t("params.add")}
        </button>
      </div>

      <Toast toast={toast} />

      {/* Form */}
      {showForm && (
        <ParameterForm
          initial={editing || EMPTY_FORM}
          onSave={handleSave}
          onCancel={() => { setShowForm(false); setEditing(null); }}
          saving={saving}
        />
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-slate-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("params.search")}
          className={`w-full pl-9 pr-4 ${inputCls}`}
          data-testid="input-param-search"
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-12 text-center">
          <SlidersHorizontal className="w-10 h-10 text-gray-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500 dark:text-slate-400">
            {search ? t("params.noResults") : t("params.empty")}
          </p>
          {!search && (
            <button
              onClick={() => { setEditing(null); setShowForm(true); }}
              className="mt-4 text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {t("params.addFirst")}
            </button>
          )}
        </div>
      ) : (
        Object.entries(grouped).map(([cat, items]) => (
          <div key={cat} className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-3 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50">
              <Tag className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">{cat}</span>
              <span className="ml-auto text-xs text-gray-400 dark:text-slate-500">{items.length} param{items.length > 1 ? "s" : ""}</span>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-slate-800">
              {items.map((p) => (
                <div key={p._id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors group">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold text-gray-900 dark:text-slate-100">{p.name}</span>
                      {p.label && <span className="text-xs text-gray-500 dark:text-slate-400">— {p.label}</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className="flex items-center gap-1 text-xs">
                        <span className="w-2 h-2 rounded-full bg-indigo-400 inline-block"></span>
                        <span className="text-gray-600 dark:text-slate-300 font-medium">{String(p.value1)}</span>
                        {p.unit && <span className="text-gray-400">{p.unit}</span>}
                      </span>
                      <span className="flex items-center gap-1 text-xs">
                        <span className="w-2 h-2 rounded-full bg-purple-400 inline-block"></span>
                        <span className="text-gray-600 dark:text-slate-300 font-medium">{String(p.value2)}</span>
                        {p.unit && <span className="text-gray-400">{p.unit}</span>}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openEdit(p)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                      title={t("params.edit")}
                      data-testid={`button-edit-param-${p._id}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {deleteConfirm === p._id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(p._id)}
                          className="px-2 py-1 text-xs bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                          data-testid={`button-confirm-delete-${p._id}`}
                        >
                          {t("params.confirmDelete")}
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(null)}
                          className="px-2 py-1 text-xs border border-gray-300 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          {t("params.cancel")}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteConfirm(p._id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        title={t("params.delete")}
                        data-testid={`button-delete-param-${p._id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}

      {params.length > 0 && (
        <p className="text-xs text-center text-gray-400 dark:text-slate-600 pb-2">
          {params.length} paramètre{params.length > 1 ? "s" : ""} au total
        </p>
      )}
    </div>
  );
}

export default ParametersPage;
