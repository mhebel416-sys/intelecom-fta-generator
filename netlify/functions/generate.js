const Anthropic = require("@anthropic-ai/sdk").default;

const INDUSTRY_SERVICE_MAP = {
  Healthcare: "Cybersecurity",
  "Legal/Professional Services": "Cybersecurity",
  "Auto Dealerships": "VoIP/Cloud Communications",
  "Manufacturing/Industrial": "Managed IT Services",
  "Financial Services": "Cybersecurity",
  Education: "Managed IT Services",
  "Construction/Real Estate": "Access Control/Surveillance",
  "General SMB": "Managed IT Services",
};

function buildPrompt(data) {
  const {
    firstName,
    lastName,
    company,
    title,
    industry,
    companySize,
    painPoints,
    serviceAngle,
    sequenceLength,
  } = data;

  const resolvedService =
    serviceAngle === "Auto-select based on industry"
      ? INDUSTRY_SERVICE_MAP[industry] || "Managed IT Services"
      : serviceAngle;

  const prospect = [firstName, lastName].filter(Boolean).join(" ");
  const titleLine = title ? `, ${title}` : "";
  const sizeLabel = companySize ? ` (${companySize} employees)` : "";
  const contextBlock = painPoints
    ? `\nAdditional context about their situation: ${painPoints}`
    : "";

  return `You are a cold email copywriter for In-Telecom, a managed IT and cybersecurity company headquartered in the Dallas-Fort Worth (DFW) area.

ABOUT IN-TELECOM:
- Services: Managed IT Services, Co-Managed IT, Cybersecurity, VoIP/Cloud Communications, Access Control, Video Surveillance, Business Fiber Internet, POTS Line Replacement, Cloud Contact Center
- Website: in-telecom.com
- Focus: Local DFW businesses; relationship-driven, hands-on service

PROSPECT:
- Name: ${prospect}${titleLine}
- Company: ${company}${sizeLabel}
- Industry: ${industry}
- Primary angle: ${resolvedService}${contextBlock}

TASK: Write exactly ${sequenceLength} cold emails for a sales rep at In-Telecom to send to this prospect. The goal of every email is to book a short 20-30 minute First Time Appointment (FTA) — not a product demo, just a quick meeting.

RULES:
- Every email must be under 120 words (body only, not counting subject)
- Tone: Conversational, direct, human — no corporate jargon
- Never open with "I hope this email finds you well" or similar filler phrases
- Lead with a specific industry pain point or insight, not a company pitch
- Each email must have a different hook, angle, or subject line — vary them meaningfully
- Personalize to the ${industry} industry and the ${resolvedService} service angle
- Close with a low-friction CTA focused on booking the FTA (e.g., "Worth a 20-minute chat?", "Open to a quick call this week?")
- Sign as a sales rep from In-Telecom
- Do NOT mention pricing
- Do NOT use ALL CAPS in subject lines or body

FORMAT — use exactly this structure for each email, with a blank line between emails:

EMAIL 1
Subject: [subject line here]
[body here]

EMAIL 2
Subject: [subject line here]
[body here]

Continue through EMAIL ${sequenceLength}. Output nothing before EMAIL 1 and nothing after the last email body.`;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  let data;
  try {
    data = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON body" }) };
  }

  const { firstName, company, industry, sequenceLength } = data;
  if (!firstName || !company || !industry || !sequenceLength) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Missing required fields: firstName, company, industry, sequenceLength" }),
    };
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "ANTHROPIC_API_KEY is not configured." }),
    };
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const prompt = buildPrompt(data);

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = message.content.find((b) => b.type === "text")?.text || "";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result: raw }),
    };
  } catch (err) {
    console.error("Anthropic API error:", err.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message || "Failed to generate emails." }),
    };
  }
};
