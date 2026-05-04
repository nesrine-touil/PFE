import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Factory, BarChart3, TrendingUp, Settings, SlidersHorizontal, LogOut, X } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider";
import { useAuth } from "../auth/AuthProvider";
import { useSidebar } from "./SidebarContext";
import LogoutModal from "./LogoutModal";

const menuItems = [
  { key: "menu.dashboard", icon: LayoutDashboard, to: "/dashboard" },
  { key: "menu.production", icon: Factory, to: "/production" },
  { key: "menu.kpis", icon: BarChart3, to: "/kpis" },
  { key: "menu.forecast", icon: TrendingUp, to: "/forecast" },
  { key: "menu.parameters", icon: SlidersHorizontal, to: "/parameters" },
  { key: "menu.settings", icon: Settings, to: "/settings" },
];

function Sidebar() {
  const { t } = useI18n();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { collapsed, mobileOpen, closeMobile } = useSidebar();
  const [showLogout, setShowLogout] = useState(false);

  const handleLogoutConfirm = () => {
    logout();
    navigate("/login");
  };

  const expanded = !collapsed;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className={`border-b border-white/10 ${collapsed ? "px-3 py-5" : "px-5 py-5"}`}>
        <div className={`flex items-center ${collapsed ? "justify-center" : "gap-2.5"}`}>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/90 flex items-center justify-center shadow-lg shadow-indigo-500/20 flex-shrink-0">
            <Factory className="w-[18px] h-[18px] text-white" />
          </div>
          {expanded && (
            <div className="overflow-hidden">
              <span className="text-sm font-bold tracking-tight block leading-tight whitespace-nowrap" data-testid="text-logo">
                {t("app.name")}
              </span>
              <span className="text-[10px] uppercase tracking-widest text-slate-400 leading-tight whitespace-nowrap">
                {t("app.subtitle")}
              </span>
            </div>
          )}
        </div>
      </div>

      <nav className={`flex-1 py-4 space-y-0.5 ${collapsed ? "px-2" : "px-3"}`}>
        {menuItems.map((item) => (
          <NavLink
            key={item.key}
            to={item.to}
            onClick={closeMobile}
            className={({ isActive }) =>
              `w-full flex items-center ${collapsed ? "justify-center" : "gap-3"} px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? "bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`
            }
            title={collapsed ? t(item.key) : undefined}
            data-testid={`link-menu-${item.key}`}
          >
            <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
            {expanded && <span className="whitespace-nowrap overflow-hidden">{t(item.key)}</span>}
          </NavLink>
        ))}
      </nav>

      <div className={`mt-auto border-t border-slate-700 ${collapsed ? "px-2" : "px-3"}`}>
        <div className="pt-4 pb-3">
          <button
            onClick={() => setShowLogout(true)}
            className={`w-full flex items-center justify-center gap-2.5 py-2.5 bg-gradient-to-r from-red-600 to-red-500 text-white text-sm font-semibold tracking-wide rounded-2xl shadow-lg shadow-red-900/20 transition-all duration-300 hover:scale-[1.02] hover:shadow-red-500/30 active:scale-[0.98] ${
              collapsed ? "px-2" : "px-4"
            }`}
            title={collapsed ? t("login.logout") : undefined}
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {expanded && <span className="whitespace-nowrap">{t("login.logout")}</span>}
          </button>
        </div>
        {expanded && (
          <div className="px-2 pb-4">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{t("app.version")}</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:flex fixed top-0 left-0 h-screen bg-gradient-to-b from-slate-900 to-slate-800 dark:from-slate-950 dark:to-slate-900 text-white flex-col z-50 transition-all duration-300 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
        data-testid="sidebar"
      >
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={closeMobile}
          data-testid="sidebar-overlay"
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-screen w-64 bg-gradient-to-b from-slate-900 to-slate-800 dark:from-slate-950 dark:to-slate-900 text-white flex flex-col z-50 lg:hidden transition-all duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        data-testid="sidebar-mobile"
      >
        <button
          onClick={closeMobile}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors z-10"
          data-testid="button-close-sidebar"
        >
          <X className="w-5 h-5" />
        </button>
        {sidebarContent}
      </aside>

      <LogoutModal
        open={showLogout}
        onCancel={() => setShowLogout(false)}
        onConfirm={handleLogoutConfirm}
      />
    </>
  );
}

export default Sidebar;
