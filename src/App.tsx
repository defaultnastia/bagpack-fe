import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { User } from "firebase/auth";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Globe2,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { firebaseAuth, firebaseConfigured } from "./firebase";
import { messages, type Locale } from "./locales";
import { applyTheme, type ThemeMode } from "./theme";

const destinations = [
  {
    image: "photo-1519681393784-d120267933ba",
    days: 5,
    tag: "MOUNTAIN AIR",
    tone: "violet",
  },
  {
    image: "photo-1555881400-74d7acaacd8b",
    days: 3,
    tag: "SLOW CITY",
    tone: "orange",
  },
  {
    image: "photo-1500530855697-b586d89ba3ee",
    days: 6,
    tag: "WILD & FREE",
    tone: "green",
  },
  {
    image: "photo-1493976040374-85c8e12f0c0e",
    days: 4,
    tag: "FAR AWAY",
    tone: "pink",
  },
  {
    image: "photo-1518837695005-2083093ee35b",
    days: 5,
    tag: "SALT IN THE AIR",
    tone: "blue",
  },
  {
    image: "photo-1501785888041-af3ef285b470",
    days: 2,
    tag: "WEEKEND RESET",
    tone: "yellow",
  },
];

const imageUrl = (id: string, width = 900) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

function formatDays(count: number, locale: Locale) {
  if (locale === "uk") {
    const lastTwo = count % 100;
    const last = count % 10;
    const unit =
      lastTwo >= 11 && lastTwo <= 14
        ? "днів"
        : last === 1
          ? "день"
          : last >= 2 && last <= 4
            ? "дні"
            : "днів";
    return `${count} ${unit}`;
  }
  if (locale === "es") return `${count} ${count === 1 ? "día" : "días"}`;
  return `${count} ${count === 1 ? "day" : "days"}`;
}

type ModalState = { title: string; description: string } | null;
type AdminUser = {
  id: string;
  username: string;
  createdAt: string;
  authType: "username" | "google";
};

const usernameAuthEmail = (username: string) =>
  `${username.trim().toLowerCase()}@accounts.bagpack.invalid`;

function getStored<T extends string>(
  key: string,
  fallback: T,
  allowed: readonly T[],
): T {
  const value = localStorage.getItem(key) as T | null;
  return value && allowed.includes(value) ? value : fallback;
}

export default function App() {
  const [locale, setLocale] = useState<Locale>(() =>
    getStored("bagpack-locale", "en", ["en", "uk", "es"]),
  );
  const [theme, setTheme] = useState<ThemeMode>(() =>
    getStored("bagpack-theme", "light", ["light", "dark"]),
  );
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(!firebaseConfigured);
  const [profileReady, setProfileReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState<ModalState>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminBusy, setAdminBusy] = useState(false);
  const [issuedPassword, setIssuedPassword] = useState<{
    username: string;
    password: string;
  } | null>(null);
  const apiBase = (
    import.meta.env.VITE_API_BASE_URL || "http://localhost:3000"
  ).replace(/\/$/, "");
  const t = messages[locale];
  const signedIn = Boolean(user);

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => {
    localStorage.setItem("bagpack-locale", locale);
    document.documentElement.lang = locale === "uk" ? "uk" : locale;
  }, [locale]);
  useEffect(() => {
    localStorage.setItem("bagpack-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!firebaseAuth) return;
    return onAuthStateChanged(firebaseAuth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setProfileReady(!nextUser);
      if (!nextUser) setIsAdmin(false);
      setNotice("");
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    void user
      .getIdToken()
      .then((token) =>
        fetch(`${apiBase}/api/users/me`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        }),
      )
      .then((response) => {
        if (!response.ok) throw new Error("Bagpack profile unavailable");
        setProfileReady(true);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setProfileReady(true);
        setNotice(t.profileError);
      });
    return () => controller.abort();
  }, [user, t.profileError]);

  useEffect(() => {
    if (!user) return;
    void user
      .getIdTokenResult()
      .then((token) => setIsAdmin(token.claims.admin === true));
  }, [user]);

  useEffect(() => {
    if (!user || !isAdmin) {
      setAdminUsers([]);
      return;
    }
    const controller = new AbortController();
    void user
      .getIdToken()
      .then((token) =>
        fetch(`${apiBase}/api/admin/users`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        }),
      )
      .then(async (response) => {
        if (!response.ok) throw new Error("admin list unavailable");
        const body = (await response.json()) as { users: AdminUser[] };
        setAdminUsers(body.users);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setNotice(t.adminLoadError);
      });
    return () => controller.abort();
  }, [user, isAdmin, apiBase, t.adminLoadError]);

  async function handleGoogleLogin() {
    if (!firebaseAuth) {
      setNotice(t.configError);
      return;
    }
    setNotice("");
    try {
      await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
      setLoginOpen(false);
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "unknown";
      console.error(
        "Google sign-in failed:",
        code,
        error instanceof Error ? error.message : "",
      );
      setNotice(t.loginError);
    }
  }

  async function handleCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!firebaseAuth) {
      setAuthError(t.configError);
      return;
    }
    const username = usernameInput.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      setAuthError(t.usernameError);
      return;
    }
    setAuthBusy(true);
    setAuthError("");
    try {
      if (authMode === "signup") {
        const response = await fetch(`${apiBase}/api/users`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password: passwordInput }),
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(body.error || t.authError);
        }
      }
      await signInWithEmailAndPassword(
        firebaseAuth,
        usernameAuthEmail(username),
        passwordInput,
      );
      setLoginOpen(false);
      setPasswordInput("");
      setNotice("");
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "unknown";
      console.error("Username authentication failed:", code);
      setAuthError(
        error instanceof Error && !("code" in error)
          ? error.message
          : t.authError,
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    if (firebaseAuth) await signOut(firebaseAuth);
    setIssuedPassword(null);
  }

  async function adminRequest(path: string, method: "POST" | "DELETE") {
    if (!user) return null;
    const token = await user.getIdToken();
    return fetch(`${apiBase}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  async function handleTemporaryPassword(username: string) {
    setAdminBusy(true);
    setIssuedPassword(null);
    try {
      const response = await adminRequest(
        `/api/admin/users/${encodeURIComponent(username)}/temporary-password`,
        "POST",
      );
      if (!response?.ok) throw new Error(t.adminActionError);
      const body = (await response.json()) as { temporaryPassword: string };
      setIssuedPassword({ username, password: body.temporaryPassword });
    } catch {
      setNotice(t.adminActionError);
    } finally {
      setAdminBusy(false);
    }
  }

  async function handleDeleteAccount(id: string) {
    if (!window.confirm(t.adminConfirmDelete)) return;
    setAdminBusy(true);
    try {
      const response = await adminRequest(
        `/api/admin/users/${encodeURIComponent(id)}`,
        "DELETE",
      );
      if (!response?.ok) throw new Error(t.adminActionError);
      setAdminUsers((current) => current.filter((entry) => entry.id !== id));
      setIssuedPassword(null);
    } catch {
      setNotice(t.adminActionError);
    } finally {
      setAdminBusy(false);
    }
  }

  function openModal(title: string, description: string) {
    setModal({ title, description });
  }

  if (!authReady || (signedIn && !profileReady)) {
    return (
      <div className="loading-screen">
        <span className="brand-mark">b.</span>
        <p>{t.loading}</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="Bagpack home">
          BAGPACK<span className="wordmark-period">.</span>
        </a>
        <div className="header-actions">
          <label className="locale-picker" aria-label="Language">
            <Globe2 size={16} strokeWidth={1.8} />
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value as Locale)}
              aria-label="Choose language"
            >
              <option value="en">EN</option>
              <option value="uk">УКР</option>
              <option value="es">ES</option>
            </select>
          </label>
          <button
            className="theme-toggle"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            aria-label={
              theme === "light"
                ? "Switch to dark theme"
                : "Switch to light theme"
            }
            title={theme === "light" ? "Dark mode" : "Light mode"}
          >
            {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
          </button>
          {signedIn ? (
            <button className="auth-button" onClick={() => void handleLogout()}>
              <LogOut size={15} />
              {t.logout}
            </button>
          ) : (
            <button
              className="auth-button"
              onClick={() => {
                setLoginOpen(true);
                setAuthError("");
              }}
            >
              <LogIn size={15} />
              {t.login}
            </button>
          )}
        </div>
      </header>

      <main id="top" className="main-content">
        <section className={`hero ${signedIn ? "hero-member" : ""}`}>
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              {signedIn ? t.yourSpace : t.featured}
            </div>
            <h1>
              {signedIn ? t.memberTitle : t.guestTitle}
              <span className="hero-spark">✳</span>
            </h1>
            <p className="hero-subtitle">
              {signedIn ? t.memberSubtitle : t.guestSubtitle}
            </p>
            {!signedIn && (
              <p className="login-hint">
                <span className="hint-line" />
                {t.loginHint}
              </p>
            )}
          </div>
        </section>

        {notice && (
          <div className="notice" role="status">
            {notice}
            <button onClick={() => setNotice("")} aria-label={t.close}>
              <X size={15} />
            </button>
          </div>
        )}

        {!signedIn ? (
          <section className="destination-grid" aria-label={t.featured}>
            {destinations.map((destination, index) => (
              <button
                className={`destination-card card-${destination.tone}`}
                key={destination.image}
                onClick={() => openModal(t.locations[index], t.detail)}
              >
                <img
                  src={imageUrl(destination.image)}
                  alt=""
                  loading={index > 2 ? "lazy" : "eager"}
                />
                <span className="card-shade" />
                <span className="card-topline">
                  <span>{destination.tag}</span>
                  <ArrowUpRight size={17} />
                </span>
                <span className="card-caption">
                  <span className="card-place">{t.places[index]}</span>
                  <span className="card-meta">
                    <MapPin size={13} />
                    {formatDays(destination.days, locale)}
                    <span className="meta-divider">·</span>
                    {index % 2 === 0 ? "✦" : "↗"} {t.trips}
                  </span>
                </span>
              </button>
            ))}
          </section>
        ) : (
          <section className="member-grid" aria-label={t.yourSpace}>
            <button
              className="member-trip-card"
              onClick={() => openModal(t.savedTrip, t.savedDescription)}
            >
              <img
                src={imageUrl("photo-1500534623283-312aade485b7", 1100)}
                alt=""
              />
              <span className="card-shade" />
              <span className="member-trip-top">
                <span className="private-pill">
                  <span />
                  PRIVATE TRIP
                </span>
                <ArrowUpRight size={19} />
              </span>
              <span className="member-trip-bottom">
                <span className="member-trip-label">{t.savedTrip}</span>
                <strong>{t.places[0]}</strong>
                <span className="member-trip-meta">
                  <MapPin size={14} /> {formatDays(5, locale)} <span>·</span>{" "}
                  {t.comingSoon}
                </span>
              </span>
            </button>
            <button
              className="action-card add-card"
              onClick={() => openModal(t.addTrip, t.addTripDescription)}
            >
              <span className="action-icon">
                <Plus size={21} />
              </span>
              <span className="action-copy">
                <strong>{t.addTrip}</strong>
                <small>{t.addTripDescription}</small>
              </span>
              <ArrowDownRight className="action-arrow" size={19} />
            </button>
            <button
              className="action-card inspiration-card"
              onClick={() => openModal(t.findTrip, t.findTripDescription)}
            >
              <span className="inspiration-image">
                <img
                  src={imageUrl("photo-1470770841072-f978cf4d019e", 450)}
                  alt=""
                />
              </span>
              <span className="action-copy">
                <small>{t.discover}</small>
                <strong>{t.findTrip}</strong>
                <small>{t.findTripDescription}</small>
              </span>
              <ArrowRight className="action-arrow" size={19} />
            </button>
          </section>
        )}

        {signedIn && isAdmin && (
          <section className="admin-section">
            <div className="admin-heading">
              <div>
                <div className="eyebrow">
                  <ShieldCheck size={13} />
                  {t.adminTitle}
                </div>
                <h2>{t.adminHeading}</h2>
              </div>
              <span className="admin-count">{adminUsers.length} / 500</span>
            </div>
            {issuedPassword && (
              <div className="issued-password" role="status">
                <div>
                  <strong>
                    {t.tempPasswordLabel} {issuedPassword.username}
                  </strong>
                  <p>{t.tempPasswordInfo}</p>
                  <code>{issuedPassword.password}</code>
                </div>
                <button
                  className="theme-toggle"
                  onClick={() => setIssuedPassword(null)}
                  aria-label={t.close}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>{t.adminUsername}</th>
                    <th>{t.adminType}</th>
                    <th>{t.adminCreated}</th>
                    <th>{t.adminActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.map((entry) => (
                    <tr key={entry.id}>
                      <td className="admin-user-name">
                        {entry.username}
                        {entry.id === user?.uid && (
                          <span className="admin-you">YOU</span>
                        )}
                      </td>
                      <td>
                        {entry.authType === "username" ? t.username : "Google"}
                      </td>
                      <td>
                        {new Intl.DateTimeFormat(
                          locale === "uk"
                            ? "uk-UA"
                            : locale === "es"
                              ? "es-ES"
                              : "en",
                          { dateStyle: "medium" },
                        ).format(new Date(entry.createdAt))}
                      </td>
                      <td className="admin-actions-cell">
                        {entry.authType === "username" && (
                          <button
                            className="admin-action-button"
                            disabled={adminBusy || entry.id === user?.uid}
                            onClick={() =>
                              void handleTemporaryPassword(entry.username)
                            }
                          >
                            <KeyRound size={14} />
                            {t.adminReset}
                          </button>
                        )}
                        <button
                          className="admin-action-button danger"
                          disabled={adminBusy || entry.id === user?.uid}
                          onClick={() => void handleDeleteAccount(entry.id)}
                        >
                          <Trash2 size={14} />
                          {t.adminDelete}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {adminUsers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="admin-empty">
                        {t.adminNoUsers}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} BAGPACK</span>
        <span className="footer-note">{t.footer}</span>
        <a href="#top">BACK TO TOP ↑</a>
      </footer>

      {modal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setModal(null)}
        >
          <section
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setModal(null)}
              aria-label={t.close}
            >
              <X size={18} />
            </button>
            <span className="modal-icon">
              <Compass size={21} />
            </span>
            <span className="modal-kicker">BAGPACK JOURNAL</span>
            <h2 id="modal-title">{modal.title}</h2>
            <p>{modal.description}</p>
            <button className="modal-action" onClick={() => setModal(null)}>
              {t.comingSoon}
              <ArrowRight size={16} />
            </button>
          </section>
        </div>
      )}

      {loginOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setLoginOpen(false)}
        >
          <section
            className="modal-card login-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setLoginOpen(false)}
              aria-label={t.close}
            >
              <X size={18} />
            </button>
            <span className="modal-icon">
              <LogIn size={20} />
            </span>
            <span className="modal-kicker">BAGPACK</span>
            <h2 id="login-title">
              {authMode === "login" ? t.signIn : t.signUp}
            </h2>
            <button
              className="google-login"
              onClick={() => void handleGoogleLogin()}
            >
              <span className="google-mark">G</span>
              {t.googleContinue}
            </button>
            <div className="auth-divider">
              <span>{t.or}</span>
            </div>
            <form
              className="login-form"
              onSubmit={(event) => void handleCredentials(event)}
            >
              <label>
                {t.username}
                <input
                  autoComplete="username"
                  maxLength={30}
                  minLength={3}
                  pattern="[A-Za-z0-9._\x2d]{3,30}"
                  required
                  value={usernameInput}
                  onChange={(event) => setUsernameInput(event.target.value)}
                />
              </label>
              <label>
                {t.password}
                <input
                  autoComplete={
                    authMode === "signup" ? "new-password" : "current-password"
                  }
                  minLength={authMode === "signup" ? 12 : 1}
                  required
                  type="password"
                  value={passwordInput}
                  onChange={(event) => setPasswordInput(event.target.value)}
                />
              </label>
              {authError && (
                <p className="auth-error" role="alert">
                  {authError}
                </p>
              )}
              <button className="modal-action auth-submit" disabled={authBusy}>
                {authBusy
                  ? t.working
                  : authMode === "login"
                    ? t.signIn
                    : t.signUp}
                <ArrowRight size={16} />
              </button>
            </form>
            <p className="auth-switch">
              {authMode === "login" ? t.noAccount : t.existingAccount}
              <button
                onClick={() => {
                  setAuthMode(authMode === "login" ? "signup" : "login");
                  setAuthError("");
                }}
              >
                {authMode === "login" ? t.signUp : t.signIn}
              </button>
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
