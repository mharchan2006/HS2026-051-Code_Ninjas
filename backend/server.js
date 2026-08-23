require("dotenv").config();
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "YOUR_API_KEY_HERE");
const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });

const history = [];
const sharedReports = {};
const followUps = {}; // opportunityId -> [{ question, answer, askedAt }]

const LANGUAGE_NAMES = {
  en: "English",
  hi: "Hindi",
  ta: "Tamil",
  te: "Telugu",
  bn: "Bengali",
};

// ---------------------------------------------------------------------------
// Prompt — now asks for severity per flag, an overall confidence score, and
// a short "what a legit offer usually has" comparison. explainMode controls
// how much detail goes into the explanation/action steps.
// ---------------------------------------------------------------------------
const SCAM_DETECTION_PROMPT = `You are a scam-detection assistant. Analyze this job/internship offer text
and determine if it shows signs of being fraudulent.

Text: "{rawText}"

Respond in this exact JSON format:
{
  "riskScore": <0-100>,
  "riskLevel": "Low" | "Medium" | "High",
  "confidence": <0-100>,
  "warningFlags": [
    {
      "label": "<short flag name, e.g. 'Upfront payment request'>",
      "matchedText": "<the exact phrase from the offer text that triggered this flag>",
      "reason": "<one sentence on why this phrase is a red flag>",
      "severity": "critical" | "moderate" | "minor"
    }
  ],
  "suspiciousLinks": ["domain1.com", ...],
  "actionSteps": ["step1", "step2", ...],
  "explanation": "<summary, length per instructions below>",
  "legitComparison": "<1-3 sentences on what a genuine offer of this kind usually includes that this one is missing or gets right, in {LANGUAGE}>"
}

Use these bands: 0-30 = Low, 31-65 = Medium, 66-100 = High.

"confidence" reflects how certain you are in this specific verdict given the
amount of information available (e.g. a very short or ambiguous message
should get a lower confidence than a detailed one with clear red flags).

For each warning flag, "matchedText" MUST be an exact substring copied from
the offer text above — do not paraphrase it. If a flag is based on the
overall tone rather than one specific phrase, use the closest short phrase
that best represents it. "severity" should reflect how strongly that single
flag on its own indicates fraud: "critical" (e.g. upfront payment,
requests for bank/ID details), "moderate" (e.g. urgency pressure, vague
role), or "minor" (e.g. small grammar issues alone).

Look for: requests for upfront payment, vague company/role details, urgency
pressure tactics, unofficial contact channels, unrealistic salary promises,
grammar/spelling issues, requests for sensitive personal info upfront,
suspicious or mismatched domains in any links. If no links are present,
return an empty array for suspiciousLinks.

For actionSteps, give 2-4 concrete next actions appropriate to the risk
level (e.g. High risk: do not pay, report to the National Cyber Crime
Reporting Portal, block the sender. Low risk: still verify the company's
official website independently, don't share ID documents yet).

{EXPLAIN_MODE_INSTRUCTION}

IMPORTANT: Write "label", "reason", "explanation", "actionSteps", and
"legitComparison" in {LANGUAGE}. Keep "riskLevel" and "severity" as the
exact English words given above, and keep "matchedText" as an exact copy
from the original offer text regardless of the requested language.

Respond with ONLY the JSON object, no extra text, no markdown code fences.`;

const EXPLAIN_MODE_INSTRUCTIONS = {
  simple:
    'For "explanation" and "actionSteps": use short, plain sentences and everyday words, ' +
    "avoiding jargon — write for someone checking their first ever job offer.",
  detailed:
    'For "explanation": give a fuller 3-4 sentence analysis referencing the specific ' +
    'patterns found. For "actionSteps": be specific and thorough.',
};

// ---------------------------------------------------------------------------
// Domain reputation — free RDAP lookup (no API key needed) to get each
// suspicious domain's registration date. Very recently registered domains
// are a strong scam signal. Falls back gracefully if the lookup fails
// (unsupported TLD, offline, rate-limited, etc).
// ---------------------------------------------------------------------------
async function checkDomainAge(domain) {
  const clean = domain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://rdap.org/domain/${clean}`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return { domain: clean, ageDays: null, note: "Registration data unavailable" };

    const data = await res.json();
    const regEvent = (data.events || []).find((e) => e.eventAction === "registration");
    if (!regEvent) return { domain: clean, ageDays: null, note: "Registration date not found" };

    const ageDays = Math.floor((Date.now() - new Date(regEvent.eventDate).getTime()) / 86400000);
    let note;
    if (ageDays < 90) note = "Registered very recently — common with scam sites";
    else if (ageDays < 365) note = "Registered less than a year ago";
    else note = "Established domain";

    return { domain: clean, ageDays, note };
  } catch {
    return { domain: clean, ageDays: null, note: "Registration data unavailable" };
  }
}

app.post("/api/analyze", async (req, res) => {
  try {
    const { rawText, source, userId, language, explainMode } = req.body;

    if (!rawText || rawText.trim().length === 0) {
      return res.status(400).json({ error: "rawText is required" });
    }

    const languageName = LANGUAGE_NAMES[language] || "English";
    const explainInstruction =
      EXPLAIN_MODE_INSTRUCTIONS[explainMode] || EXPLAIN_MODE_INSTRUCTIONS.simple;

    const finalPrompt = SCAM_DETECTION_PROMPT.replace("{rawText}", rawText)
      .replace(/{LANGUAGE}/g, languageName)
      .replace("{EXPLAIN_MODE_INSTRUCTION}", explainInstruction);

    const result = await model.generateContent(finalPrompt);
    let responseText = result.response.text().trim();
    responseText = responseText.replace(/```json\n?|```\n?/g, "").trim();

    const analysis = JSON.parse(responseText);

    // Enrich suspicious links with domain age, best-effort, in parallel.
    const rawLinks = analysis.suspiciousLinks || [];
    const domainInfo = await Promise.all(rawLinks.map(checkDomainAge));

    const opportunity = {
      id: Date.now().toString(),
      rawText,
      source: source || "Not specified",
      userId: userId || null,
      submittedAt: new Date().toISOString(),
    };

    const riskAnalysis = {
      opportunityId: opportunity.id,
      riskScore: analysis.riskScore,
      riskLevel: analysis.riskLevel,
      confidence: analysis.confidence ?? null,
      warningFlags: analysis.warningFlags || [], // [{ label, matchedText, reason, severity }]
      suspiciousLinks: rawLinks,
      domainInfo, // [{ domain, ageDays, note }]
      actionSteps: analysis.actionSteps || [],
      explanation: analysis.explanation,
      legitComparison: analysis.legitComparison || null,
      analyzedAt: new Date().toISOString(),
    };

    history.unshift({ opportunity, analysis: riskAnalysis });

    res.json({ opportunity, analysis: riskAnalysis });
  } catch (error) {
    console.error("Error analyzing opportunity:", error);
    res.status(500).json({ error: "Failed to analyze opportunity. Please try again." });
  }
});

app.get("/api/history", (req, res) => {
  const { userId } = req.query;
  const filtered = userId
    ? history.filter((entry) => entry.opportunity.userId === userId)
    : history;
  res.json(filtered);
});

app.post("/api/share", (req, res) => {
  const { opportunityId } = req.body;
  const entry = history.find((h) => h.opportunity.id === opportunityId);
  if (!entry) return res.status(404).json({ error: "Opportunity not found" });

  const shareId = crypto.randomBytes(4).toString("hex");
  sharedReports[shareId] = entry;
  res.json({ shareId });
});

app.get("/api/share/:shareId", (req, res) => {
  const entry = sharedReports[req.params.shareId];
  if (!entry) return res.status(404).json({ error: "Shared report not found" });
  res.json(entry);
});

// ---------------------------------------------------------------------------
// Trend dashboard — aggregate stats from in-memory history.
// ---------------------------------------------------------------------------
app.get("/api/stats", (req, res) => {
  const { userId } = req.query;
  const entries = userId
    ? history.filter((entry) => entry.opportunity.userId === userId)
    : history;

  const bySource = {};
  const byLevel = { Low: 0, Medium: 0, High: 0 };
  const flagCounts = {};
  let scoreSum = 0;

  for (const entry of entries) {
    const src = entry.opportunity.source || "Not specified";
    bySource[src] = (bySource[src] || 0) + 1;

    if (byLevel[entry.analysis.riskLevel] !== undefined) {
      byLevel[entry.analysis.riskLevel] += 1;
    }

    scoreSum += entry.analysis.riskScore || 0;

    for (const flag of entry.analysis.warningFlags || []) {
      const label = typeof flag === "string" ? flag : flag.label;
      if (!label) continue;
      flagCounts[label] = (flagCounts[label] || 0) + 1;
    }
  }

  const topFlags = Object.entries(flagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }));

  res.json({
    totalChecks: entries.length,
    averageScore: entries.length ? Math.round(scoreSum / entries.length) : 0,
    bySource,
    byLevel,
    topFlags,
  });
});

// ---------------------------------------------------------------------------
// Follow-up chat — ask a clarifying question about a specific result.
// ---------------------------------------------------------------------------
app.post("/api/opportunity/:id/ask", async (req, res) => {
  try {
    const { id } = req.params;
    const { question, language } = req.body;

    if (!question || !question.trim()) {
      return res.status(400).json({ error: "question is required" });
    }

    const entry = history.find((h) => h.opportunity.id === id);
    if (!entry) return res.status(404).json({ error: "Opportunity not found" });

    const languageName = LANGUAGE_NAMES[language] || "English";
    const priorThread = followUps[id] || [];

    const threadContext = priorThread
      .map((t) => `Q: ${t.question}\nA: ${t.answer}`)
      .join("\n\n");

    const prompt = `You are a scam-detection assistant continuing a conversation about a
job/internship offer you already analyzed.

Original offer text: "${entry.opportunity.rawText}"

Your analysis: risk score ${entry.analysis.riskScore}/100 (${entry.analysis.riskLevel}).
Explanation: ${entry.analysis.explanation}

${threadContext ? `Earlier follow-up questions in this thread:\n${threadContext}\n` : ""}

The user now asks: "${question}"

Answer their question directly and specifically, grounded in the offer text
and your analysis above. Keep it to 2-4 sentences. Write the answer in
${languageName}. Respond with ONLY the answer text, no JSON, no markdown.`;

    const result = await model.generateContent(prompt);
    const answer = result.response.text().trim();

    if (!followUps[id]) followUps[id] = [];
    followUps[id].push({ question, answer, askedAt: new Date().toISOString() });

    res.json({ question, answer });
  } catch (error) {
    console.error("Error answering follow-up:", error);
    res.status(500).json({ error: "Failed to answer question. Please try again." });
  }
});

app.get("/api/opportunity/:id/ask", (req, res) => {
  res.json(followUps[req.params.id] || []);
});

app.get("/", (req, res) => {
  res.send("ScamCheck backend is running");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`ScamCheck backend running on port ${PORT}`);
});
