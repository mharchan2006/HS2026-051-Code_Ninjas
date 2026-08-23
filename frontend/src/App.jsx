import React, { useState } from "react";
import MascotShield from "./MascotShield.jsx";
import RiskGauge from "./RiskGauge.jsx";
import "./App.css";

// Point this at your backend. Local dev default shown below.
const API_URL = "http://localhost:5000/api/analyze";

const SOURCES = ["WhatsApp", "Email", "Instagram", "LinkedIn", "Other"];

export default function App() {
  const [rawText, setRawText] = useState("");
  const [source, setSource] = useState("WhatsApp");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { opportunity, analysis }
  const [error, setError] = useState(null);

  // Mascot state derives from the current result's risk level.
  // "High" -> high-risk (sword). "Low" / "Medium" -> low-risk (welcoming). No result yet -> idle.
  const mascotState = !result
    ? "idle"
    : result.analysis.riskLevel === "High"
    ? "high-risk"
    : "low-risk";

  async function handleAnalyze() {
    if (!rawText.trim()) {
      setError("Paste the offer text before analyzing.");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch(API_URL, {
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

  return (
    <div className="page">
      <header className="header">
        <div className="header__brand">
          <MascotShield state={mascotState} />
          <span className="header__title">ScamCheck</span>
        </div>
      </header>

      <main className="hero">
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

            <p className="explanation">{result.analysis.explanation}</p>
          </section>
        )}
      </main>
    </div>
  );
}