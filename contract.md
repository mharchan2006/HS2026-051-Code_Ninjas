Core data model
Opportunity = {
  id: string,
  rawText: string,        // pasted job/internship offer text
  source: string,          // e.g. "WhatsApp", "Email", "Instagram" (optional, user-selected)
  submittedAt: string      // ISO timestamp
}

RiskAnalysis = {
  opportunityId: string,
  riskScore: number,       // 0-100, higher = more suspicious
  riskLevel: "Low" | "Medium" | "High",
  warningFlags: string[],  // e.g. ["Asks for upfront payment", "Vague company details"]
  explanation: string,     // short human-readable summary of why
  analyzedAt: string
}

API endpoints
POST /api/analyze
  in:  { rawText: string, source?: string }
  out: { opportunity: Opportunity, analysis: RiskAnalysis }

GET /api/history
  out: { opportunity: Opportunity, analysis: RiskAnalysis }[]

Module ownership
Frontend owns: the input form, results display, loading state
Backend owns: calling the Gemini/Claude API, parsing its response into the RiskAnalysis shape, validation (e.g. reject empty text)
The AI prompt itself owns: producing risk score + flags + explanation — frontend never calculates risk, it only displays what the backend returns


The actual AI prompt
You are a scam-detection assistant. Analyze this job/internship offer text
and determine if it shows signs of being fraudulent.

Text: "{rawText}"

Respond in this exact JSON format:
{
  "riskScore": <0-100>,
  "riskLevel": "Low" | "Medium" | "High",
  "warningFlags": ["flag1", "flag2", ...],
  "explanation": "<2-3 sentence plain-language summary>"
}

Look for: requests for upfront payment, vague company/role details, urgency
pressure tactics, unofficial contact channels, unrealistic salary promises,
grammar/spelling issues, requests for sensitive personal info upfront.
