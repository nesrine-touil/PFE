import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { I18nProvider } from "./i18n/I18nProvider";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { SidebarProvider, useSidebar } from "./components/SidebarContext";
import Dashboard from "./pages/Dashboard";
import Production from "./pages/Production";
import Kpis from "./pages/Kpis";
import Forecast from "./pages/Forecast";
import SettingsPage from "./pages/SettingsPage";
import ParametersPage from "./pages/ParametersPage";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Sidebar from "./components/Sidebar";
import StatusBar from "./components/StatusBar";
import { Loader2 } from "lucide-react";

function ProtectedLayout() {
  const { isAuthenticated, loading } = useAuth();
  const { collapsed } = useSidebar();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar />
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${
          collapsed ? "lg:ml-[72px]" : "lg:ml-64"
        }`}
      >
        <StatusBar />
        <main className="flex-1 p-4 sm:p-6 overflow-auto">
          <Routes>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/production" element={<Production />} />
            <Route path="/kpis" element={<Kpis />} />
            <Route path="/forecast" element={<Forecast />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/parameters" element={<ParametersPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/forgot-password" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <ForgotPassword />} />
      <Route path="/reset-password/:token" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <ResetPassword />} />
      <Route path="/*" element={<ProtectedLayout />} />
    </Routes>
  );
}

function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <SidebarProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AppRoutes />
          </BrowserRouter>
        </SidebarProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

export default App;
