const Anthropic = require("@anthropic-ai/sdk").default;

async function analyzeWebsite(websiteUrl, client) {
  const messages = [
    {
      role: "user",
      content: `Fetch and analyze this business website to help a telecom/IT sales team understand the prospect.
Website URL: ${websiteUrl}

After fetching the page, return a JSON object with exactly these keys (no other text):
{
  "industry": "specific business type (e.g. 'Pediatric dental practice', 'Personal injury law firm')",
  "estimatedSize": "one of: 1-25 / 26-75 / 76-250 / 250+ / unknown",
  "primaryServices": ["their main products or services"],
  "locations": ["cities or regions they operate in"],
  "complianceNeeds": ["applicable regulations: HIPAA, PCI-DSS, SOX, FERPA, GLBA, etc"],
  "techSignals": ["any technology clues: phone systems, cloud tools, IT mentions"],
  "painPoints": ["2-3 specific IT or telecom challenges likely for this business type"],
  "tone": "one word: professional / casual / technical / family-owned / corporate / medical / legal",
  "keyFacts": ["2-3 specific facts from this website useful for personalizing a cold sales email"],
  "suggestedServiceAngle": "best fit from: Managed IT Services | Cybersecurity | VoIP/Cloud Communications | Access Control/Surveillance | Business Fiber Internet | POTS Line Replacement"
}
Return ONLY the JSON object.`,
    },
  ];

  let response;
  let iterations = 0;
  while (iterations < 5) {
    iterations++;
    response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      tools: [{ type: "web_fetch_20260209", name: "web_fetch" }],
      messages,
    });
    if (response.stop_reason === "end_turn") break;
    if (response.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: response.content });
      continue;
    }
    break;
  }

  const text = response?.content?.find((b) => b.type === "text")?.text || "{}";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  try {
    return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch {
    return null;
  }
}

function buildPrompt(data, intel) {
  const { firstName, lastName, company, title, serviceAngle, sequenceLength } = data;

  const resolvedService =
    serviceAngle === "Auto-select based on website"
      ? intel?.suggestedServiceAngle || "Managed IT Services"
      : serviceAngle;

  const prospect = [firstName, lastName].filter(Boolean).join(" ");
  const titleLine = title ? `, ${title}` : "";

  let contextLines = [];
  if (intel) {
    if (intel.industry) contextLines.push(`- Business type: ${intel.industry}`);
    if (intel.estimatedSize && intel.estimatedSize !== "unknown")
      contextLines.push(`- Estimated size: ${intel.estimatedSize} employees`);
    if (intel.locations?.length)
      contextLines.push(`- Locations: ${intel.locations.join(", ")}`);
    if (intel.primaryServices?.length)
      contextLines.push(`- Their services: ${intel.primaryServices.join(", ")}`);
    if (intel.complianceNeeds?.length)
      contextLines.push(`- Compliance needs: ${intel.complianceNeeds.join(", ")}`);
    if (intel.techSignals?.length)
      contextLines.push(`- Tech signals: ${intel.techSignals.join(", ")}`);
    if (intel.painPoints?.length)
      contextLines.push(`- Likely pain points: ${intel.painPoints.join("; ")}`);
    if (intel.tone) contextLines.push(`- Company tone/culture: ${intel.tone}`);
    if (intel.keyFacts?.length)
      contextLines.push(`- Key facts for personalization: ${intel.keyFacts.join("; ")}`);
  }

  const contextBlock = contextLines.length
    ? `\nPROSPECT CONTEXT (inferred from their website):\n${contextLines.join("\n")}`
    : "";

  return `You are a cold email copywriter for In-Telecom, a managed IT and cybersecurity company headquartered in the Dallas-Fort Worth (DFW) area.

ABOUT IN-TELECOM:
- Services: Managed IT Services, Co-Managed IT, Cybersecurity, VoIP/Cloud Communications, Access Control, Video Surveillance, Business Fiber Internet, POTS Line Replacement, Cloud Contact Center
- Website: in-telecom.com
- Focus: Local DFW businesses; relationship-driven, hands-on service

PROSPECT:
- Name: ${prospect}${titleLine}
- Company: ${company}
- Primary service angle: ${resolvedService}${contextBlock}

TASK: Write exactly ${sequenceLength} cold emails for a sales rep at In-Telecom to send to this prospect. The goal of every email is to book a short 20-30 minute First Time Appointment (FTA) — not a product demo, just a quick meeting.

RULES:
- Every email must be under 120 words (body only, not counting subject)
- Tone: Conversational, direct, human — no corporate jargon
- Never open with "I hope this email finds you well" or similar filler phrases
- Lead with a specific pain point or insight drawn from what you know about their actual business — not a generic industry pitch
- Each email must have a different hook, angle, or subject line — vary them meaningfully
- Use the prospect context above to make each email feel written specifically for this company
- Focus on the ${resolvedService} service angle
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

  const { firstName, company, website, sequenceLength } = data;
  if (!firstName || !company || !website || !sequenceLength) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Missing required fields: firstName, company, website, sequenceLength" }),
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
    const intel = await analyzeWebsite(website, client);
    const prompt = buildPrompt(data, intel);

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = message.content.find((b) => b.type === "text")?.text || "";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result: raw, intel }),
    };
  } catch (err) {
    console.error("Anthropic API error:", err.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message || "Failed to generate emails." }),
    };
  }
};
