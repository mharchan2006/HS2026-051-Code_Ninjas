import React, { useState, useEffect } from "react";
import MascotShield from "./MascotShield.jsx";
import RiskGauge from "./RiskGauge.jsx";
import "./App.css";

const API_BASE = "https://hs2026-051-code-ninjas.onrender.com";
const SOURCES = ["WhatsApp", "Email", "Instagram", "LinkedIn", "Other"];
const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी (Hindi)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "bn", label: "বাংলা (Bengali)" },
];
const EXPLAIN_MODES = [
  { code: "simple", label: "Simple" },
  { code: "detailed", label: "Detailed" },
];

const EXAMPLE_OFFERS = [
  {
    level: "High",
    source: "WhatsApp",
    text: `Congratulations!! You are SELECTED for Data Entry Internship at Google India.
Salary: ₹45,000/month, work only 2 hours daily from home.
To confirm your seat, pay a refundable registration fee of ₹1500 to this
UPI ID: hrgoogle2024@ybl within 24 hours or your slot will be given to
someone else. Send your Aadhar card photo and bank details to confirm.
Apply now: https://google-careers-in.xyz/apply
Contact only on WhatsApp: +91 98765xxxxx`,
  },
  {
    level: "Medium",
    source: "Email",
    text: `Hi, we're hiring for a Social Media Marketing Intern role at a growing
startup. Stipend ₹8,000/month, 3 months, remote. We need someone who can
join immediately. Please share your resume and a recent photo to
hr.marketingteam@gmail.com to proceed. Limited seats available this week!`,
  },
  {
    level: "Low",
    source: "Email",
    text: `Dear Candidate, thank you for applying to the Software Engineering
Internship at Zoho Corporation. We'd like to invite you for a technical
interview on Tuesday at 3 PM via our official portal. Please confirm your
availability by replying to this email or visiting careers.zoho.com to
schedule. No fees are required at any stage of our hiring process.`,
  },
];

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("scamcheck_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [loginName, setLoginName] = useState("");
  const [loginEmail, setLoginEmail] = useState("");

  const [rawText, setRawText] = useState("");
  const [source, setSource] = useState("WhatsApp");
  const [language, setLanguage] = useState("en");
  const [explainMode, setExplainMode] = useState("simple");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [view, setView] = useState("check"); // "check" | "history" | "stats"
  const [shareStatus, setShareStatus] = useState("");
  const [expandedFlag, setExpandedFlag] = useState(null); // index of the open flag, or null

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [followUpQuestion, setFollowUpQuestion] = useState("");
  const [followUpThread, setFollowUpThread] = useState([]);
  const [followUpLoading, setFollowUpLoading] = useState(false);

  const mascotState = !result
    ? "idle"
    : result.analysis.riskLevel === "High"
    ? "high-risk"
    : "low-risk";

  useEffect(() => {
    if (user) fetchHistory();
  }, [result, user]);

  useEffect(() => {
    if (view === "stats" && user) fetchStats();
  }, [view, user]);

  async function fetchHistory() {
    try {
      const url = user
        ? `${API_BASE}/api/history?userId=${user.id}`
        : `${API_BASE}/api/history`;
      const res = await fetch(url);
      if (res.ok) setHistory(await res.json());
    } catch {
      // History is a nice-to-have — fail silently if it's unreachable.
    }
  }

  async function fetchStats() {
    setStatsLoading(true);
    try {
      const url = user
        ? `${API_BASE}/api/stats?userId=${user.id}`
        : `${API_BASE}/api/stats`;
      const res = await fetch(url);
      if (res.ok) setStats(await res.json());
    } catch {
      // Trends is a nice-to-have — fail silently if it's unreachable.
    } finally {
      setStatsLoading(false);
    }
  }

  function handleLogin(e) {
    e.preventDefault();
    if (!loginName.trim() || !loginEmail.trim()) return;
    const newUser = {
      id: loginEmail.trim().toLowerCase(),
      name: loginName.trim(),
      email: loginEmail.trim(),
    };
    localStorage.setItem("scamcheck_user", JSON.stringify(newUser));
    setUser(newUser);
  }

  function handleLogout() {
    localStorage.removeItem("scamcheck_user");
    setUser(null);
    setHistory([]);
    setResult(null);
    setStats(null);
  }

  async function handleAnalyze() {
    if (!rawText.trim()) {
      setError("Paste the offer text before analyzing.");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    setShareStatus("");
    setExpandedFlag(null);
    setFollowUpThread([]);
    setFollowUpQuestion("");

    try {
      const res = await fetch(`${API_BASE}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText, source, userId: user?.id, language, explainMode }),
      });

      if (!res.ok) throw new Error("Analysis failed. Please try again.");
      setResult(await res.json());
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleShare() {
    if (!result) return;
    setShareStatus("copying");
    try {
      const res = await fetch(`${API_BASE}/api/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: result.opportunity.id }),
      });
      const data = await res.json();
      const shareText =
        `ScamCheck Report — Risk: ${result.analysis.riskLevel} (${result.analysis.riskScore}/100)\n` +
        `${result.analysis.explanation}\n` +
        `Report ID: ${data.shareId}`;
      await navigator.clipboard.writeText(shareText);
      setShareStatus("copied");
      setTimeout(() => setShareStatus(""), 2000);
    } catch {
      setShareStatus("");
    }
  }

  async function handleAskFollowUp(e) {
    e.preventDefault();
    if (!followUpQuestion.trim() || !result) return;
    const question = followUpQuestion.trim();
    setFollowUpQuestion("");
    setFollowUpLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/opportunity/${result.opportunity.id}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, language }),
      });
      if (!res.ok) throw new Error("Couldn't get an answer. Please try again.");
      const data = await res.json();
      setFollowUpThread((t) => [...t, data]);
    } catch {
      setFollowUpThread((t) => [
        ...t,
        { question, answer: "Sorry, something went wrong answering that. Please try again." },
      ]);
    } finally {
      setFollowUpLoading(false);
    }
  }

  function loadExample(example) {
    setRawText(example.text);
    setSource(example.source);
    setError(null);
  }

  function loadFromHistory(entry) {
    setResult(entry);
    setRawText(entry.opportunity.rawText);
    setSource(entry.opportunity.source);
    setView("check");
    setExpandedFlag(null);
    setFollowUpThread([]);
    setFollowUpQuestion("");
  }

  // ---------- Login screen ----------
  if (!user) {
    return (
      <div className="page">
        <header className="header">
          <div className="header__brand">
            <MascotShield state="idle" />
            <span className="header__title">ScamCheck</span>
          </div>
        </header>
        <main className="hero">
          <h1>Welcome to ScamCheck</h1>
          <p className="hero__subtitle">
            Sign in to check offers and keep a history of your past checks.
          </p>
          <section className="card">
            <form onSubmit={handleLogin}>
              <label className="field-label" htmlFor="loginName">
                Name
              </label>
              <input
                id="loginName"
                className="select"
                style={{ marginBottom: 22 }}
                placeholder="Your name"
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
              />

              <label className="field-label" htmlFor="loginEmail">
                Email
              </label>
              <input
                id="loginEmail"
                type="email"
                className="select"
                style={{ marginBottom: 24 }}
                placeholder="you@example.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />

              <button className="btn-primary" type="submit">
                Continue
              </button>
            </form>
          </section>
        </main>
        <footer className="footer">© 2026 Code Ninjas</footer>
      </div>
    );
  }

  // ---------- Main app ----------
  return (
    <div className="page">
      <header className="header">
        <div className="header__brand">
          <MascotShield key={result?.opportunity?.id || "idle"} state={mascotState} />
          <span className="header__title">ScamCheck</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className={`header__history-btn ${view === "check" ? "header__history-btn--active" : ""}`}
            onClick={() => setView("check")}
          >
            Check
          </button>
          <button
            className={`header__history-btn ${view === "history" ? "header__history-btn--active" : ""}`}
            onClick={() => setView("history")}
          >
            History ({history.length})
          </button>
          <button
            className={`header__history-btn ${view === "stats" ? "header__history-btn--active" : ""}`}
            onClick={() => setView("stats")}
          >
            Trends
          </button>
          <button className="header__history-btn" onClick={handleLogout}>
            {user.name}
          </button>
        </div>
      </header>

      <main className="hero hero--with-sidebar">
        <aside className="app-sidebar">
          <div className="sidebar-card">
            <span className="sidebar-badge">How it works</span>
            <ul>
              <li>Paste the offer text you received</li>
              <li>Gemini scans it for scam red flags</li>
              <li>Get a risk score, explanation, and next steps</li>
            </ul>
          </div>
          <div className="sidebar-card">
            <span className="sidebar-badge">Stay safe</span>
            <ul>
              <li>Never pay to "confirm" a job offer</li>
              <li>Verify the company's official website</li>
              <li>Don't share ID or bank details upfront</li>
            </ul>
          </div>
          <div className="sidebar-card">
            <span className="sidebar-badge">Team</span>
            <p className="sidebar-card__text">Built by Code Ninjas.</p>
          </div>
        </aside>

        <div className="app-content">
        {view === "history" && (
          <section className="history">
            <h2 className="results__heading">Past checks</h2>
            {history.length === 0 && (
              <p className="hero__subtitle">No checks yet — analyze an offer to see it here.</p>
            )}
            {history.map((entry) => (
              <button
                key={entry.opportunity.id}
                className={`history__item history__item--${entry.analysis.riskLevel.toLowerCase()}`}
                onClick={() => loadFromHistory(entry)}
              >
                <span className="history__score">{entry.analysis.riskScore}</span>
                <span className="history__text">
                  {entry.opportunity.rawText.slice(0, 60)}
                  {entry.opportunity.rawText.length > 60 ? "…" : ""}
                </span>
                <span className="history__level">{entry.analysis.riskLevel}</span>
              </button>
            ))}
          </section>
        )}

        {view === "stats" && (
          <section className="history">
            <h2 className="results__heading">Your trends</h2>
            {statsLoading && <p className="hero__subtitle">Loading…</p>}
            {!statsLoading && stats && stats.totalChecks === 0 && (
              <p className="hero__subtitle">No checks yet — analyze an offer to see trends here.</p>
            )}
            {!statsLoading && stats && stats.totalChecks > 0 && (
              <>
                <div className="stats-grid">
                  <div className="stats-tile">
                    <span className="stats-tile__value">{stats.totalChecks}</span>
                    <span className="stats-tile__label">Total checks</span>
                  </div>
                  <div className="stats-tile">
                    <span className="stats-tile__value">{stats.averageScore}</span>
                    <span className="stats-tile__label">Avg. risk score</span>
                  </div>
                  <div className="stats-tile">
                    <span className="stats-tile__value">{stats.byLevel.High}</span>
                    <span className="stats-tile__label">High risk found</span>
                  </div>
                </div>

                <div className="flags" style={{ marginTop: 20 }}>
                  <span className="flags__label">Most common red flags</span>
                  <div className="flags__list">
                    {stats.topFlags.length === 0 && (
                      <span className="hero__subtitle">None yet</span>
                    )}
                    {stats.topFlags.map((f) => (
                      <span key={f.label} className="flag-chip">
                        {f.label} ({f.count})
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flags" style={{ marginTop: 20 }}>
                  <span className="flags__label">Checks by source</span>
                  <div className="flags__list">
                    {Object.entries(stats.bySource).map(([src, count]) => (
                      <span key={src} className="flag-chip">
                        {src} ({count})
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {view === "check" && (
          <>
            <h1>Verify your opportunity</h1>
            <p className="hero__subtitle">
              Ensure your job offer is legitimate before you share personal information.
            </p>

            <section className="card">
              <div className="examples">
                <span className="examples__label">Try an example:</span>
                <div className="examples__buttons">
                  {EXAMPLE_OFFERS.map((example) => (
                    <button
                      key={example.level}
                      type="button"
                      className={`example-btn example-btn--${example.level.toLowerCase()}`}
                      onClick={() => loadExample(example)}
                      disabled={loading}
                    >
                      {example.level} risk
                    </button>
                  ))}
                </div>
              </div>

              <label className="field-label" htmlFor="rawText">
                Paste offer text
              </label>
              <textarea
                id="rawText"
                className={`textarea ${loading ? "textarea--busy" : ""}`}
                placeholder="Paste the job or internship offer you received here..."
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={7}
                disabled={loading}
              />

              <div style={{ display: "flex", gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <label className="field-label" htmlFor="source">
                    Source
                  </label>
                  <select
                    id="source"
                    className="select"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    disabled={loading}
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ flex: 1 }}>
                  <label className="field-label" htmlFor="language">
                    Result language
                  </label>
                  <select
                    id="language"
                    className="select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    disabled={loading}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ flex: 1 }}>
                  <label className="field-label" htmlFor="explainMode">
                    Explanation style
                  </label>
                  <select
                    id="explainMode"
                    className="select"
                    value={explainMode}
                    onChange={(e) => setExplainMode(e.target.value)}
                    disabled={loading}
                  >
                    {EXPLAIN_MODES.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error && <p className="error-text">{error}</p>}

              <button className="btn-primary" onClick={handleAnalyze} disabled={loading}>
                {loading ? (
                  <span className="btn-spinner" aria-label="Analyzing">
                    <span className="dot" />
                    <span className="dot" />
                    <span className="dot" />
                  </span>
                ) : (
                  "Analyze Offer"
                )}
              </button>
            </section>

            {/* Empty state — shown before any check has been run */}
            {!result && !loading && (
              <section className="empty-state">
                <MascotShield state="idle" />
                <p>Paste an offer above to get started</p>
              </section>
            )}

            {result && (
              <section
                className={`results results--${result.analysis.riskLevel.toLowerCase()} results--visible`}
              >
                <h2 className="results__heading">Risk Analysis</h2>

                <RiskGauge score={result.analysis.riskScore} level={result.analysis.riskLevel} />

                {typeof result.analysis.confidence === "number" && (
                  <p className="confidence-note">
                    AI confidence in this verdict:{" "}
                    <strong>
                      {result.analysis.confidence >= 70
                        ? "High"
                        : result.analysis.confidence >= 40
                        ? "Medium"
                        : "Low"}
                    </strong>{" "}
                    ({result.analysis.confidence}/100)
                  </p>
                )}

                {result.analysis.warningFlags.length > 0 && (
                  <div className="flags">
                    <span className="flags__label">
                      Detected flags — click any flag to see why
                    </span>
                    <div className="flags__list">
                      {result.analysis.warningFlags.map((flag, i) => {
                        const severity = typeof flag === "object" ? flag.severity : null;
                        return (
                          <button
                            key={i}
                            type="button"
                            className={`flag-chip flag-chip--clickable ${
                              severity ? `flag-chip--${severity}` : ""
                            } ${expandedFlag === i ? "flag-chip--open" : ""}`}
                            style={{ animationDelay: `${i * 100}ms` }}
                            onClick={() => setExpandedFlag(expandedFlag === i ? null : i)}
                          >
                            {typeof flag === "string" ? flag : flag.label}
                          </button>
                        );
                      })}
                    </div>

                    {expandedFlag !== null &&
                      typeof result.analysis.warningFlags[expandedFlag] === "object" && (
                        <div className="flag-detail">
                          {result.analysis.warningFlags[expandedFlag].severity && (
                            <span
                              className={`severity-badge severity-badge--${result.analysis.warningFlags[expandedFlag].severity}`}
                            >
                              {result.analysis.warningFlags[expandedFlag].severity}
                            </span>
                          )}
                          <p className="flag-detail__matched">
                            "{result.analysis.warningFlags[expandedFlag].matchedText}"
                          </p>
                          <p className="flag-detail__reason">
                            {result.analysis.warningFlags[expandedFlag].reason}
                          </p>
                        </div>
                      )}
                  </div>
                )}

                {result.analysis.suspiciousLinks?.length > 0 && (
                  <div className="flags">
                    <span className="flags__label">Suspicious links</span>
                    <div className="flags__list">
                      {result.analysis.suspiciousLinks.map((link, i) => {
                        const info = result.analysis.domainInfo?.find((d) => d.domain === link);
                        return (
                          <span key={i} className="flag-chip flag-chip--link" title={info?.note || ""}>
                            {link}
                            {info?.ageDays !== null && info?.ageDays !== undefined && (
                              <span className="flag-chip__meta">
                                {" "}
                                · {info.ageDays < 365
                                  ? `${info.ageDays}d old`
                                  : `${Math.floor(info.ageDays / 365)}y old`}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <p className="explanation">{result.analysis.explanation}</p>

                {result.analysis.legitComparison && (
                  <div className="legit-comparison">
                    <span className="flags__label">What a genuine offer usually has</span>
                    <p className="legit-comparison__text">{result.analysis.legitComparison}</p>
                  </div>
                )}

                {result.analysis.actionSteps?.length > 0 && (
                  <div className="action-steps">
                    <span className="flags__label">What to do next</span>
                    <ul className="action-steps__list">
                      {result.analysis.actionSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="follow-up">
                  <span className="flags__label">Ask a follow-up question</span>
                  {followUpThread.map((t, i) => (
                    <div key={i} className="follow-up__item">
                      <p className="follow-up__question">{t.question}</p>
                      <p className="follow-up__answer">{t.answer}</p>
                    </div>
                  ))}
                  <form className="follow-up__form" onSubmit={handleAskFollowUp}>
                    <input
                      className="select"
                      placeholder="e.g. Is this company name real?"
                      value={followUpQuestion}
                      onChange={(e) => setFollowUpQuestion(e.target.value)}
                      disabled={followUpLoading}
                    />
                    <button
                      className="btn-primary follow-up__submit"
                      type="submit"
                      disabled={followUpLoading || !followUpQuestion.trim()}
                    >
                      {followUpLoading ? "…" : "Ask"}
                    </button>
                  </form>
                </div>

                <button className="btn-share" onClick={handleShare} disabled={shareStatus === "copying"}>
                  {shareStatus === "copied" ? "Copied to clipboard!" : "Copy Share Summary"}
                </button>
              </section>
            )}
          </>
        )}
        </div>
      </main>
      <footer className="footer">© 2026 Code Ninjas</footer>
    </div>
  );
}

