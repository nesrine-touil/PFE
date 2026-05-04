import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Factory, Loader2, AlertCircle, CheckCircle, Lock, Eye, EyeOff, ArrowLeft, Clock } from "lucide-react";

function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [validating, setValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(null);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  // Validate token on mount
  useEffect(() => {
    async function validate() {
      try {
        const res = await fetch(`/api/auth/reset-password/${token}`);
        const json = await res.json();
        if (json.ok && json.valid) {
          setTokenValid(true);
          setSecondsLeft(json.expiresInSeconds || 300);
        } else {
          setTokenError(json.error || "Lien invalide ou expiré.");
        }
      } catch {
        setTokenError("Impossible de joindre le serveur.");
      } finally {
        setValidating(false);
      }
    }
    validate();
  }, [token]);

  // Countdown timer
  useEffect(() => {
    if (!tokenValid || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      setTokenValid(false);
      setTokenError("Ce lien a expiré. Veuillez faire une nouvelle demande.");
      return;
    }
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [tokenValid, secondsLeft]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/auth/reset-password/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (json.ok) {
        setSuccess(true);
        setTimeout(() => navigate("/login"), 4000);
      } else {
        setError(json.error || "Erreur lors de la réinitialisation.");
      }
    } catch {
      setError("Impossible de joindre le serveur.");
    } finally {
      setSubmitting(false);
    }
  }

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const strength = password.length === 0 ? 0 : password.length < 6 ? 1 : password.length < 10 ? 2 : 3;
  const strengthLabel = ["", "Faible", "Moyen", "Fort"];
  const strengthColor = ["", "bg-red-400", "bg-amber-400", "bg-green-500"];

  const inputCls = "w-full pl-10 pr-10 py-2.5 border border-gray-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/90 flex items-center justify-center shadow-lg shadow-indigo-500/30 mb-4">
            <Factory className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">JETTY</h1>
          <p className="text-sm text-slate-400 mt-1">Système de contrôle de production</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl p-7 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100 text-center">
              Nouveau mot de passe
            </h2>
          </div>

          {validating && (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
              <p className="text-sm text-gray-500 dark:text-slate-400">Vérification du lien...</p>
            </div>
          )}

          {!validating && !tokenValid && (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-5 text-center">
                <AlertCircle className="w-8 h-8 text-red-500" />
                <p className="text-sm text-red-700 dark:text-red-400">{tokenError}</p>
              </div>
              <Link
                to="/forgot-password"
                className="flex items-center justify-center gap-2 w-full text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Faire une nouvelle demande
              </Link>
              <Link
                to="/login"
                className="flex items-center justify-center gap-1.5 w-full text-sm text-gray-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Retour à la connexion
              </Link>
            </div>
          )}

          {!validating && tokenValid && success && (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl px-4 py-5 text-center">
                <CheckCircle className="w-8 h-8 text-green-500" />
                <p className="text-sm font-medium text-green-700 dark:text-green-400">
                  Mot de passe mis à jour avec succès !
                </p>
                <p className="text-xs text-green-600 dark:text-green-500">
                  Redirection vers la page de connexion...
                </p>
              </div>
            </div>
          )}

          {!validating && tokenValid && !success && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Timer */}
              {secondsLeft !== null && (
                <div className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${secondsLeft < 60 ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400" : "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400"}`}>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Ce lien expire dans <strong>{fmt(secondsLeft)}</strong></span>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2.5 text-sm text-red-700 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                  Nouveau mot de passe
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-slate-500" />
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputCls}
                    placeholder="Minimum 6 caractères"
                    required
                    data-testid="input-new-password"
                  />
                  <button type="button" onClick={() => setShowPass((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-300">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {password.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex gap-1 flex-1">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= strength ? strengthColor[strength] : "bg-gray-200 dark:bg-slate-700"}`} />
                      ))}
                    </div>
                    <span className={`text-xs font-medium ${strength === 3 ? "text-green-500" : strength === 2 ? "text-amber-500" : "text-red-400"}`}>
                      {strengthLabel[strength]}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                  Confirmer le mot de passe
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-slate-500" />
                  <input
                    type={showConfirm ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className={`${inputCls} ${confirm && confirm !== password ? "border-red-400 focus:ring-red-400" : ""}`}
                    placeholder="Répétez le mot de passe"
                    required
                    data-testid="input-confirm-password"
                  />
                  <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-300">
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirm && confirm !== password && (
                  <p className="mt-1 text-xs text-red-500">Les mots de passe ne correspondent pas.</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !password || !confirm}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="button-reset-submit"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                {submitting ? "Mise à jour..." : "Mettre à jour le mot de passe"}
              </button>

              <Link
                to="/login"
                className="flex items-center justify-center gap-1.5 w-full text-sm text-gray-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Retour à la connexion
              </Link>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-slate-500 mt-6">
          JETTY Production Control System v1.0.0
        </p>
      </div>
    </div>
  );
}

export default ResetPassword;
