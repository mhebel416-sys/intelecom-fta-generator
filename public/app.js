"use strict";

// ── DOM refs ───────────────────────────────────────────────────────────────
const form = document.getElementById("emailForm");
const generateBtn = document.getElementById("generateBtn");
const loadingState = document.getElementById("loadingState");
const resultsSection = document.getElementById("resultsSection");
const errorSection = document.getElementById("errorSection");
const emailCards = document.getElementById("emailCards");
const resultsTitle = document.getElementById("resultsTitle");
const copyAllBtn = document.getElementById("copyAllBtn");
const regenerateBtn = document.getElementById("regenerateBtn");
const newSequenceBtn = document.getElementById("newSequenceBtn");
const retryBtn = document.getElementById("retryBtn");
const serviceAngleSelect = document.getElementById("serviceAngle");
const serviceAngleHint = document.getElementById("serviceAngleHint");
const intelBanner = document.getElementById("intelBanner");
const stepAnalyze = document.getElementById("stepAnalyze");
const stepWrite = document.getElementById("stepWrite");
const stepAnalyzeLabel = document.getElementById("stepAnalyzeLabel");

document.getElementById("year").textContent = new Date().getFullYear();

// ── Service angle hint ─────────────────────────────────────────────────────
serviceAngleSelect.addEventListener("change", () => {
  if (serviceAngleSelect.value === "Auto-select based on website") {
    serviceAngleHint.textContent = "Best angle will be picked after analyzing their site";
    serviceAngleHint.style.opacity = "1";
  } else {
    serviceAngleHint.textContent = "";
    serviceAngleHint.style.opacity = "0";
  }
});

// ── URL normalization ──────────────────────────────────────────────────────
function normalizeUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "https://" + trimmed;
}

// ── Validation ─────────────────────────────────────────────────────────────
function validate() {
  let valid = true;
  ["firstName", "company", "website"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el.value.trim()) {
      el.classList.add("invalid");
      valid = false;
    } else {
      el.classList.remove("invalid");
    }
  });
  return valid;
}

document.querySelectorAll("input, select").forEach((el) => {
  el.addEventListener("input", () => el.classList.remove("invalid"));
  el.addEventListener("change", () => el.classList.remove("invalid"));
});

// ── State helpers ──────────────────────────────────────────────────────────
function showSection(section) {
  [loadingState, resultsSection, errorSection].forEach((s) => s.classList.add("hidden"));
  if (section) section.classList.remove("hidden");
}

function setLoading(active) {
  generateBtn.disabled = active;
  generateBtn.querySelector(".btn-text").textContent = active
    ? "Generating…"
    : "Generate Email Sequence";
}

// ── Loading step animation ─────────────────────────────────────────────────
let stepTimer = null;

function startLoadingSteps() {
  // Reset both steps
  stepAnalyze.querySelector(".step-dot").classList.add("active");
  stepAnalyze.querySelector(".step-dot").classList.remove("done");
  stepWrite.querySelector(".step-dot").classList.remove("active", "done");
  stepAnalyzeLabel.textContent = "Analyzing prospect website…";

  // After ~15s, transition to writing step
  stepTimer = setTimeout(() => {
    stepAnalyze.querySelector(".step-dot").classList.remove("active");
    stepAnalyze.querySelector(".step-dot").classList.add("done");
    stepAnalyzeLabel.textContent = "Website analyzed ✓";
    stepWrite.querySelector(".step-dot").classList.add("active");
  }, 15000);
}

function stopLoadingSteps() {
  if (stepTimer) {
    clearTimeout(stepTimer);
    stepTimer = null;
  }
}

// ── Intel banner ───────────────────────────────────────────────────────────
function renderIntelBanner(intel) {
  if (!intel || !intel.industry) {
    intelBanner.classList.add("hidden");
    return;
  }
  const pills = [];
  if (intel.industry) pills.push(intel.industry);
  if (intel.estimatedSize && intel.estimatedSize !== "unknown")
    pills.push(`~${intel.estimatedSize} employees`);
  if (intel.suggestedServiceAngle) pills.push(intel.suggestedServiceAngle);
  if (intel.locations?.length) pills.push(intel.locations[0]);

  intelBanner.innerHTML = `
    <span class="intel-label">Website intel</span>
    ${pills.map((p) => `<span class="intel-pill">${escapeHtml(p)}</span>`).join("")}
  `;
  intelBanner.classList.remove("hidden");
}

// ── Email parser ───────────────────────────────────────────────────────────
function parseEmails(raw) {
  const emails = [];
  const parts = raw.split(/^EMAIL\s+\d+\s*$/im).filter((s) => s.trim());
  parts.forEach((part, i) => {
    const lines = part.trim().split("\n");
    let subject = "";
    let bodyLines = [];
    let foundSubject = false;

    for (const line of lines) {
      const subjectMatch = line.match(/^Subject:\s*(.+)$/i);
      if (subjectMatch && !foundSubject) {
        subject = subjectMatch[1].trim();
        foundSubject = true;
      } else if (foundSubject) {
        bodyLines.push(line);
      }
    }

    if (!subject && lines.length) {
      subject = lines[0].trim();
      bodyLines = lines.slice(1);
    }

    const body = bodyLines.join("\n").replace(/^\n+/, "").replace(/\n+$/, "");
    if (subject || body) {
      emails.push({ index: i + 1, subject, body });
    }
  });
  return emails;
}

// ── Copy helpers ───────────────────────────────────────────────────────────
async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    flashCopied(btn);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    flashCopied(btn);
  }
}

function flashCopied(btn) {
  const orig = btn.textContent;
  btn.textContent = "Copied!";
  btn.classList.add("copied");
  setTimeout(() => {
    btn.textContent = orig;
    btn.classList.remove("copied");
  }, 2000);
}

// ── Render emails ──────────────────────────────────────────────────────────
function renderEmails(emails, prospectName, company) {
  emailCards.innerHTML = "";

  const allText = emails
    .map((e) => `EMAIL ${e.index}\nSubject: ${e.subject}\n\n${e.body}`)
    .join("\n\n---\n\n");

  emails.forEach((email) => {
    const card = document.createElement("div");
    card.className = "email-card";

    card.innerHTML = `
      <div class="email-card-header">
        <span class="email-label">Email ${email.index}</span>
        <button class="copy-single-btn" data-index="${email.index}">Copy</button>
      </div>
      <div class="email-subject-row">
        <span class="subject-label">Subject</span>
        <div class="email-subject">${escapeHtml(email.subject)}</div>
      </div>
      <div class="email-body">${escapeHtml(email.body)}</div>
    `;

    const singleText = `Subject: ${email.subject}\n\n${email.body}`;
    card.querySelector(".copy-single-btn").addEventListener("click", (e) => {
      copyText(singleText, e.currentTarget);
    });

    emailCards.appendChild(card);
  });

  copyAllBtn.onclick = () => copyText(allText, copyAllBtn);

  const name = [prospectName, company].filter(Boolean).join(" @ ");
  resultsTitle.textContent = name ? `Email Sequence — ${name}` : "Email Sequence";
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ── Generate ───────────────────────────────────────────────────────────────
let lastFormData = null;

async function generate(data) {
  setLoading(true);
  showSection(loadingState);
  startLoadingSteps();

  try {
    const res = await fetch("/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.error || `Server error ${res.status}`);
    }

    stopLoadingSteps();

    const emails = parseEmails(json.result || "");
    if (!emails.length) {
      throw new Error("No emails were returned. Please try again.");
    }

    renderEmails(emails, data.firstName, data.company);
    renderIntelBanner(json.intel);
    showSection(resultsSection);
  } catch (err) {
    stopLoadingSteps();
    document.getElementById("errorMessage").textContent =
      err.message || "Something went wrong. Please try again.";
    showSection(errorSection);
  } finally {
    setLoading(false);
  }
}

// ── Form submit ────────────────────────────────────────────────────────────
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validate()) return;

  const rawWebsite = document.getElementById("website").value.trim();

  const data = {
    firstName: document.getElementById("firstName").value.trim(),
    lastName: document.getElementById("lastName").value.trim(),
    company: document.getElementById("company").value.trim(),
    title: document.getElementById("title").value.trim(),
    website: normalizeUrl(rawWebsite),
    companySize: document.getElementById("companySize").value,
    serviceAngle: document.getElementById("serviceAngle").value,
    sequenceLength: document.getElementById("sequenceLength").value,
  };

  lastFormData = data;
  await generate(data);
});

// ── Regenerate / New sequence ──────────────────────────────────────────────
regenerateBtn.addEventListener("click", () => {
  if (lastFormData) generate(lastFormData);
});

newSequenceBtn.addEventListener("click", () => {
  showSection(null);
  form.reset();
  serviceAngleHint.textContent = "";
  intelBanner.classList.add("hidden");
  lastFormData = null;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

retryBtn.addEventListener("click", () => {
  if (lastFormData) {
    generate(lastFormData);
  } else {
    showSection(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});
