import React, { useState, useEffect } from "react";
import MascotShield from "./MascotShield.jsx";
import RiskGauge from "./RiskGauge.jsx";
import "./App.css";

const API_BASE = "http://localhost:5000";
const SOURCES = ["WhatsApp", "Email", "Instagram", "LinkedIn", "Other"];

export default function App() {
  const [rawText, setRawText] = useState("");
  const [source, setSource] = useState("WhatsApp");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const mascotState = !result
    ? "idle"
    : result.analysis.riskLevel === "High"
    ? "high-risk"
    : "low-risk";

  // Load history once on mount, and again each time a new analysis completes.
  useEffect(() => {
    fetchHistory();
  }, [result]);

  async function fetchHistory() {
    try {
      const res = await fetch(`${API_BASE}/api/history`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch {
      // History is a nice-to-have — fail silently if it's unreachable.
    }
  }

  async function handleAnalyze() {
    if (!rawText.trim()) {
      setError("Paste the offer text before analyzing.");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch(`${API_BASE}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText, source }),
      });

      if (!res.ok) {
        throw new Error("Analysis failed. Please try again.");
      }

      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function loadFromHistory(entry) {
    setResult(entry);
    setRawText(entry.opportunity.rawText);
    setSource(entry.opportunity.source);
    setShowHistory(false);
  }

  return (
    <div className="page">
      <header className="header">
        <div className="header__brand">
          <MascotShield state={mascotState} />
          <span className="header__title">ScamCheck</span>
        </div>
        <button
          className="header__history-btn"
          onClick={() => setShowHistory((s) => !s)}
        >
          History ({history.length})
        </button>
      </header>

      <main className="hero">
        {showHistory ? (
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
        ) : (
          <>
            <h1>Verify your opportunity</h1>
            <p className="hero__subtitle">
              Ensure your job offer is legitimate before you share personal information.
            </p>

            <section className="card">
              <label className="field-label" htmlFor="rawText">
                Paste offer text
              </label>
              <textarea
                id="rawText"
                className="textarea"
                placeholder="Paste the job or internship offer you received here..."
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={7}
              />

              <label className="field-label" htmlFor="source">
                Source
              </label>
              <select
                id="source"
                className="select"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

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

            {result && (
              <section
                className={`results results--${result.analysis.riskLevel.toLowerCase()} results--visible`}
              >
                <h2 className="results__heading">Risk Analysis</h2>

                <RiskGauge
                  score={result.analysis.riskScore}
                  level={result.analysis.riskLevel}
                />

                {result.analysis.warningFlags.length > 0 && (
                  <div className="flags">
                    <span className="flags__label">Detected flags</span>
                    <div className="flags__list">
                      {result.analysis.warningFlags.map((flag, i) => (
                        <span
                          key={i}
                          className="flag-chip"
                          style={{ animationDelay: `${i * 100}ms` }}
                        >
                          {flag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {result.analysis.suspiciousLinks &&
                  result.analysis.suspiciousLinks.length > 0 && (
                    <div className="flags">
                      <span className="flags__label">Suspicious links</span>
                      <div className="flags__list">
                        {result.analysis.suspiciousLinks.map((link, i) => (
                          <span key={i} className="flag-chip flag-chip--link">
                            {link}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                <p className="explanation">{result.analysis.explanation}</p>

                {result.analysis.actionSteps &&
                  result.analysis.actionSteps.length > 0 && (
                    <div className="action-steps">
                      <span className="flags__label">What to do next</span>
                      <ul className="action-steps__list">
                        {result.analysis.actionSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}