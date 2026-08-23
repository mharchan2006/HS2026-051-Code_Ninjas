require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
app.use(cors());
app.use(express.json());

// Paste your Gemini API key from Google AI Studio here (or use an env variable)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "YOUR_API_KEY_HERE");
const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });

const SCAM_DETECTION_PROMPT = `You are a scam-detection assistant. Analyze this job/internship offer text
and determine if it shows signs of being fraudulent.

Text: "{rawText}"

Respond in this exact JSON format:
{
  "riskScore": <0-100>,
  "riskLevel": "Low" | "Medium" | "High",
  "warningFlags": ["flag1", "flag2", ...],
  "explanation": "<2-3 sentence plain-language summary>"
}

Use these bands: 0-30 = Low, 31-65 = Medium, 66-100 = High.

Look for: requests for upfront payment, vague company/role details, urgency
pressure tactics, unofficial contact channels, unrealistic salary promises,
grammar/spelling issues, requests for sensitive personal info upfront.

Respond with ONLY the JSON object, no extra text, no markdown code fences.`;

app.post("/api/analyze", async (req, res) => {
  try {
    const { rawText, source } = req.body;

    if (!rawText || rawText.trim().length === 0) {
      return res.status(400).json({ error: "rawText is required" });
    }

    const finalPrompt = SCAM_DETECTION_PROMPT.replace("{rawText}", rawText);

    const result = await model.generateContent(finalPrompt);
    let responseText = result.response.text().trim();

    // Strip markdown code fences if the model adds them anyway
    responseText = responseText.replace(/```json\n?|```\n?/g, "").trim();

    const analysis = JSON.parse(responseText);

    const opportunity = {
      id: Date.now().toString(),
      rawText,
      source: source || "Not specified",
      submittedAt: new Date().toISOString(),
    };

    const riskAnalysis = {
      opportunityId: opportunity.id,
      riskScore: analysis.riskScore,
      riskLevel: analysis.riskLevel,
      warningFlags: analysis.warningFlags,
      explanation: analysis.explanation,
      analyzedAt: new Date().toISOString(),
    };

    res.json({ opportunity, analysis: riskAnalysis });
  } catch (error) {
    console.error("Error analyzing opportunity:", error);
    res.status(500).json({ error: "Failed to analyze opportunity. Please try again." });
  }
});

app.get("/", (req, res) => {
  res.send("ScamCheck backend is running");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`ScamCheck backend running on port ${PORT}`);
});