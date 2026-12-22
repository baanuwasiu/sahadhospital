import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CircleDollarSign,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { DEMO_PASSWORD, DEMO_USER } from "../data/seed";
import { Logo } from "../components/ui";

export function LoginPage() {
  const { user, login } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const fillDemo = () => {
    setEmail(DEMO_USER.email);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password to continue.");
      return;
    }
    setSubmitting(true);
    window.setTimeout(() => {
      const message = login(email, password, remember);
      setSubmitting(false);
      if (message) {
        setError(message);
        return;
      }
      const state = location.state as { from?: string } | null;
      navigate(state?.from ?? "/", { replace: true });
    }, 380);
  };

  return (
    <div className="login-shell">
      <section className="login-story" aria-label="About the Sahad finance workspace">
        <div className="login-story__glow login-story__glow--one" />
        <div className="login-story__glow login-story__glow--two" />
        <div className="login-story__inner">
          <div className="login-story__brand">
            <span className="login-story__logo">
              <Logo light />
            </span>
            <span className="login-story__edition">Finance workspace · MVP</span>
          </div>

          <div className="login-story__hero">
            <p className="login-story__eyebrow">
              <span /> Accounting, thoughtfully built
            </p>
            <h1>
              A clearer view of
              <br />
              <em>every naira.</em>
            </h1>
            <p className="login-story__lede">
              One calm workspace for patient collections, everyday spending and the numbers that tell Sahad’s story.
            </p>
            <div className="login-story__features">
              <div>
                <span>
                  <CircleDollarSign size={18} />
                </span>
                <p>
                  <strong>Collections by revenue head</strong>
                  Know what came in, and where it came from.
                </p>
              </div>
              <div>
                <span>
                  <BookOpen size={18} />
                </span>
                <p>
                  <strong>Every figure starts with a journal</strong>
                  Double-entry, visible and easy to trace.
                </p>
              </div>
              <div>
                <span>
                  <BarChart3 size={18} />
                </span>
                <p>
                  <strong>Statements, when you need them</strong>
                  From trial balance to board-ready reports.
                </p>
              </div>
            </div>
          </div>

          <div className="login-preview" aria-hidden="true">
            <div className="login-preview__head">
              <span>
                <span className="login-preview__live" /> Latest journal
              </span>
              <span className="login-preview__tag">Posted</span>
            </div>
            <div className="login-preview__memo">
              <strong>Outpatient consultations — November collections</strong>
              <span>RCP-2026-0120 · 24 Nov 2026</span>
            </div>
            <div className="login-preview__lines">
              <div>
                <span className="login-preview__dr">Dr</span>
                <span>Cash at Bank — Current Account</span>
                <strong>₦39,860,000</strong>
              </div>
              <div>
                <span className="login-preview__cr">Cr</span>
                <span>Outpatient Consultations</span>
                <strong>₦39,860,000</strong>
              </div>
            </div>
            <div className="login-preview__foot">
              <span>Balanced entry</span>
              <span>Debits = Credits</span>
            </div>
          </div>
        </div>
        <p className="login-story__copyright">© 2026 Sahad Hospitals Ltd · A bespoke finance workspace</p>
      </section>

      <section className="login-panel">
        <div className="login-panel__mobile-brand">
          <Logo />
        </div>
        <div className="login-card">
          <span className="login-card__pill">
            <ShieldCheck size={14} /> Secure demo workspace
          </span>
          <h2>Welcome back.</h2>
          <p className="login-card__lede">Sign in to pick up where the books left off.</p>

          <form onSubmit={submit} noValidate>
            <label className="login-field">
              <span>Work email</span>
              <div className="login-field__control">
                <Mail size={17} />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@sahadhospitals.ng"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={Boolean(error)}
                />
              </div>
            </label>
            <label className="login-field">
              <span>Password</span>
              <div className="login-field__control">
                <Lock size={17} />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(error)}
                />
                <button
                  type="button"
                  className="login-field__eye"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            <div className="login-options">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span>Keep me signed in on this device</span>
              </label>
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  fillDemo();
                  setError(null);
                }}
              >
                Use demo access
              </button>
            </div>

            {error && (
              <div className="form-alert" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="login-submit" disabled={submitting}>
              <span>{submitting ? "Signing you in…" : "Sign in to Sahad"}</span>
              {!submitting && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="demo-credentials">
            <div className="demo-credentials__head">
              <span className="demo-credentials__icon">
                <ShieldCheck size={17} />
              </span>
              <div>
                <strong>Demo account</strong>
                <p>Everything lives in this browser. No server required.</p>
              </div>
            </div>
            <dl>
              <div>
                <dt>Email</dt>
                <dd>{DEMO_USER.email}</dd>
              </div>
              <div>
                <dt>Password</dt>
                <dd>{DEMO_PASSWORD}</dd>
              </div>
            </dl>
            <button type="button" className="demo-credentials__fill" onClick={fillDemo}>
              Fill in demo details
            </button>
          </div>
        </div>
        <p className="login-panel__foot">
          Prototype for evaluation · Mock data only · <span>Browser-only MVP</span>
        </p>
      </section>
    </div>
  );
}
