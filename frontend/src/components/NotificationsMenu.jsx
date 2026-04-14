import { useState, useRef, useEffect } from "react";
import { Bell } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";

const initialNotifications = [
  {
    id: 1,
    level: "red",
    messageKey: "notif.rendCritical",
    fallback: "Rendement critique - Sertissage (65%)",
    time: "5m",
  },
  {
    id: 2,
    level: "orange",
    messageKey: "notif.prodBelow",
    fallback: "Production sous objectif - Coupage",
    time: "1h",
  },
];

function NotificationsMenu() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialNotifications.length);
  const ref = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleMarkAllRead = () => {
    setUnreadCount(0);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm dark:shadow-none transition-all duration-200 hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:focus:ring-indigo-400/30"
        data-testid="button-notifications"
      >
        <Bell className="w-4 h-4 text-slate-700 dark:text-slate-200" />
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold px-1"
            data-testid="badge-unread-count"
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-1.5 w-80 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg dark:shadow-slate-950/50 z-50"
          data-testid="dropdown-notifications"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-700">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100" data-testid="text-notif-title">
              {t("notif.title")}
            </h3>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs text-indigo-600 dark:text-indigo-400 font-medium transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                data-testid="button-mark-all-read"
              >
                {t("notif.markAllRead")}
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto">
            {initialNotifications.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-slate-400 dark:text-slate-500">
                {t("notif.empty")}
              </div>
            ) : (
              initialNotifications.map((n) => (
                <div
                  key={n.id}
                  className="flex items-start gap-3 px-4 py-3 border-b border-slate-50 dark:border-slate-700 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                  data-testid={`notif-item-${n.id}`}
                >
                  <span
                    className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${
                      n.level === "red" ? "bg-red-500" : "bg-orange-400"
                    }`}
                    data-testid={`notif-dot-${n.id}`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug" data-testid={`notif-message-${n.id}`}>
                      {t(n.messageKey) !== n.messageKey ? t(n.messageKey) : n.fallback}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5" data-testid={`notif-time-${n.id}`}>
                      {n.time}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationsMenu;
