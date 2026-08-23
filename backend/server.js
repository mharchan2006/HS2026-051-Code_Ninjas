require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "YOUR_API_KEY_HERE");
const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });

// In-memory history store. Fine for a hackathon demo — resets when the
// server restarts. Swap for a real database if you need persistence.
const history = [];

const SCAM_DETECTION_PROMPT = `You are a scam-detection assistant. Analyze this job/internship offer text
and determine if it shows signs of being fraudulent.

Text: "{rawText}"

Respond in this exact JSON format:
{
  "riskScore": <0-100>,
  "riskLevel": "Low" | "Medium" | "High",
  "warningFlags": ["flag1", "flag2", ...],
  "suspiciousLinks": ["domain1.com", ...],
  "actionSteps": ["step1", "step2", ...],
  "explanation": "<2-3 sentence plain-language summary>"
}

Use these bands: 0-30 = Low, 31-65 = Medium, 66-100 = High.

Look for: requests for upfront payment, vague company/role details, urgency
pressure tactics, unofficial contact channels, unrealistic salary promises,
grammar/spelling issues, requests for sensitive personal info upfront,
suspicious or mismatched domains in any links. If no links are present,
return an empty array for suspiciousLinks.

For actionSteps, give 2-4 concrete next actions appropriate to the risk
level (e.g. High risk: do not pay, report to the National Cyber Crime
Reporting Portal, block the sender. Low risk: still verify the company's
official website independently, don't share ID documents yet).

Respond with ONLY the JSON object, no extra text, no markdown code fences.`;

// POST /api/analyze — runs the scam-risk analysis on a submitted offer
// and stores the result in the in-memory history list.
app.post("/api/analyze", async (req, res) => {
  try {
    const { rawText, source, userId } = req.body;

    if (!rawText || rawText.trim().length === 0) {
      return res.status(400).json({ error: "rawText is required" });
    }

    const finalPrompt = SCAM_DETECTION_PROMPT.replace("{rawText}", rawText);

    const result = await model.generateContent(finalPrompt);
    let responseText = result.response.text().trim();
    responseText = responseText.replace(/```json\n?|```\n?/g, "").trim();

    const analysis = JSON.parse(responseText);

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
      warningFlags: analysis.warningFlags || [],
      suspiciousLinks: analysis.suspiciousLinks || [],
      actionSteps: analysis.actionSteps || [],
      explanation: analysis.explanation,
      analyzedAt: new Date().toISOString(),
    };

    // Save to history (most recent first)
    history.unshift({ opportunity, analysis: riskAnalysis });

    res.json({ opportunity, analysis: riskAnalysis });
  } catch (error) {
    console.error("Error analyzing opportunity:", error);
    res.status(500).json({ error: "Failed to analyze opportunity. Please try again." });
  }
});

// GET /api/history — returns past checks, optionally filtered by userId.
// If no userId is given, returns everyone's checks (fine for a hackathon demo).
app.get("/api/history", (req, res) => {
  const { userId } = req.query;
  const filtered = userId
    ? history.filter((entry) => entry.opportunity.userId === userId)
    : history;
  res.json(filtered);
});

app.get("/", (req, res) => {
  res.send("ScamCheck backend is running");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`ScamCheck backend running on port ${PORT}`);
});