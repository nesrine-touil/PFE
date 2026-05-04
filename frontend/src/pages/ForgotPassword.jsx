import { useState } from "react";
import { Link } from "react-router-dom";
import { Factory, Loader2, AlertCircle, CheckCircle, Mail, ArrowLeft } from "lucide-react";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [message, setMessage] = useState("");
  const [devLink, setDevLink] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    setDevLink(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();

      if (json.ok) {
        setStatus("success");
        setMessage(json.message || "Si cet email correspond à un compte, un lien de réinitialisation a été envoyé.");
        if (json.devMode && json.resetLink) {
          setDevLink(json.resetLink);
        }
      } else {
        setStatus("error");
        setMessage(json.error || "Une erreur s'est produite. Veuillez réessayer.");
      }
    } catch {
      setStatus("error");
      setMessage("Impossible de joindre le serveur. Vérifiez votre connexion.");
    }
  }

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
              Mot de passe oublié
            </h2>
            <p className="text-xs text-gray-500 dark:text-slate-400 text-center mt-1">
              Entrez votre email pour recevoir un lien de réinitialisation.
            </p>
          </div>

          {status === "success" ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl px-4 py-5 text-center">
                <CheckCircle className="w-8 h-8 text-green-500" />
                <p className="text-sm text-green-700 dark:text-green-400">{message}</p>
              </div>

              {devLink && (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 space-y-2">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    ⚠️ Mode développement — aucun SMTP configuré
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-500">
                    Lien de réinitialisation (valide 5 min) :
                  </p>
                  <a
                    href={devLink}
                    className="block text-xs text-indigo-600 dark:text-indigo-400 hover:underline break-all"
                    data-testid="dev-reset-link"
                  >
                    {devLink}
                  </a>
                </div>
              )}

              <Link
                to="/login"
                className="flex items-center justify-center gap-2 w-full text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <ArrowLeft className="w-4 h-4" />
                Retour à la connexion
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {status === "error" && (
                <div className="flex items-center gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2.5 text-sm text-red-700 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{message}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                  Adresse email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow"
                    placeholder="admin@votre-entreprise.com"
                    autoComplete="email"
                    required
                    data-testid="input-forgot-email"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={status === "loading"}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="button-forgot-submit"
              >
                {status === "loading" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Envoi en cours...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    Envoyer le lien
                  </>
                )}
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

export default ForgotPassword;
