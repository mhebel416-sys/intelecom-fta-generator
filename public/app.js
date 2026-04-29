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

// ════════════════════════════════════════════════════════════════════════════
// TAB SWITCHING
// ════════════════════════════════════════════════════════════════════════════

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById("tab" + btn.dataset.tab.charAt(0).toUpperCase() + btn.dataset.tab.slice(1)).classList.remove("hidden");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// BULK — CONSTANTS & STATE
// ════════════════════════════════════════════════════════════════════════════

const BULK_FIELDS = [
  { key: "firstName",   label: "First Name",      required: true  },
  { key: "lastName",    label: "Last Name",        required: false },
  { key: "company",     label: "Company Name",     required: true  },
  { key: "title",       label: "Title / Role",     required: false },
  { key: "website",     label: "Website",          required: true  },
  { key: "companySize", label: "Company Size",     required: false },
  { key: "serviceAngle",label: "Service Angle",    required: false },
  { key: "context",     label: "Context / Notes",  required: false },
];

const FIELD_ALIASES = {
  firstName:    ["first name", "firstname", "first", "fname", "given name"],
  lastName:     ["last name", "lastname", "last", "lname", "surname"],
  company:      ["company name", "company", "business", "organization", "org", "account"],
  title:        ["title", "role", "job title", "position", "job role"],
  website:      ["website", "url", "web", "domain", "site", "company website", "company url"],
  companySize:  ["company size", "size", "employees", "headcount", "num employees", "# employees"],
  serviceAngle: ["service angle", "service", "angle", "product", "offering"],
  context:      ["context", "notes", "pain points", "painpoints", "additional context", "details", "notes / context"],
};

let bulkHeaders  = [];   // raw column headers from the uploaded file
let bulkRawRows  = [];   // array of { header: value } objects
let bulkMapping  = {};   // { fieldKey: "Column Header" | null }
let bulkProspects = [];  // mapped, normalized rows with selected flag
let bulkResults  = [];   // { prospect, status, emails, intel, error }

// ════════════════════════════════════════════════════════════════════════════
// BULK — FILE UPLOAD & PARSING
// ════════════════════════════════════════════════════════════════════════════

const dropzone           = document.getElementById("dropzone");
const fileInput          = document.getElementById("fileInput");
const browseBtn          = document.getElementById("browseBtn");
const downloadTemplateBtn = document.getElementById("downloadTemplateBtn");

browseBtn.addEventListener("click", (e) => { e.stopPropagation(); fileInput.click(); });
dropzone.addEventListener("click", () => fileInput.click());

dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("drag-over"); });
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) handleFile(fileInput.files[0]);
  fileInput.value = ""; // allow re-uploading same file
});

downloadTemplateBtn.addEventListener("click", () => {
  const headers = BULK_FIELDS.map((f) => f.label);
  const ws = XLSX.utils.aoa_to_sheet([headers]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Prospects");
  XLSX.writeFile(wb, "intelecom-prospect-template.xlsx");
});

function handleFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (!["xlsx", "xls", "csv"].includes(ext)) {
    alert("Please upload an .xlsx, .xls, or .csv file.");
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb   = XLSX.read(data, { type: "array" });
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

      if (!rows.length || !rows[0].length) {
        alert("The file appears to be empty.");
        return;
      }

      // First non-empty row = headers
      bulkHeaders = rows[0].map((h) => String(h).trim()).filter(Boolean);
      bulkRawRows = [];

      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        // Skip entirely empty rows
        if (row.every((cell) => String(cell).trim() === "")) continue;
        const obj = {};
        bulkHeaders.forEach((h, i) => { obj[h] = String(row[i] ?? "").trim(); });
        bulkRawRows.push(obj);
      }

      if (bulkRawRows.length > 500) {
        alert("File has more than 500 data rows. Please trim it to 500 or fewer.");
        return;
      }

      bulkMapping = autoMap(bulkHeaders);
      showMappingStep();
    } catch (err) {
      alert("Could not parse the file. Make sure it's a valid Excel or CSV file.");
      console.error(err);
    }
  };
  reader.readAsArrayBuffer(file);
}

function autoMap(headers) {
  const mapping = {};
  BULK_FIELDS.forEach((field) => {
    const aliases = FIELD_ALIASES[field.key];
    const match = headers.find((h) =>
      aliases.some((alias) => h.toLowerCase() === alias)
    ) || headers.find((h) =>
      aliases.some((alias) => h.toLowerCase().includes(alias))
    ) || null;
    mapping[field.key] = match;
  });
  return mapping;
}

// ════════════════════════════════════════════════════════════════════════════
// BULK — COLUMN MAPPING STEP
// ════════════════════════════════════════════════════════════════════════════

const bulkUploadStep   = document.getElementById("bulkUploadStep");
const bulkMappingStep  = document.getElementById("bulkMappingStep");
const bulkPreviewStep  = document.getElementById("bulkPreviewStep");
const bulkProgressSection = document.getElementById("bulkProgressSection");
const mappingRows      = document.getElementById("mappingRows");
const mappingConfirmBtn = document.getElementById("mappingConfirmBtn");
const mappingBackBtn   = document.getElementById("mappingBackBtn");

function showBulkStep(step) {
  [bulkUploadStep, bulkMappingStep, bulkPreviewStep, bulkProgressSection]
    .forEach((s) => s.classList.add("hidden"));
  step.classList.remove("hidden");
}

function showMappingStep() {
  mappingRows.innerHTML = "";

  BULK_FIELDS.forEach((field) => {
    const row = document.createElement("div");
    row.className = "mapping-row";

    const label = document.createElement("div");
    label.className = "mapping-field-label";
    label.innerHTML = field.required
      ? `${field.label} <span class="req-star">*</span>`
      : field.label;

    const arrow = document.createElement("div");
    arrow.className = "mapping-arrow";
    arrow.textContent = "→";

    const sel = document.createElement("select");
    sel.className = "mapping-select";
    sel.dataset.field = field.key;

    const noneOpt = document.createElement("option");
    noneOpt.value = "";
    noneOpt.textContent = field.required ? "— select a column —" : "— skip —";
    noneOpt.className = "mapping-none-option";
    sel.appendChild(noneOpt);

    bulkHeaders.forEach((h) => {
      const opt = document.createElement("option");
      opt.value = h;
      opt.textContent = h;
      if (bulkMapping[field.key] === h) opt.selected = true;
      sel.appendChild(opt);
    });

    row.appendChild(label);
    row.appendChild(arrow);
    row.appendChild(sel);
    mappingRows.appendChild(row);
  });

  showBulkStep(bulkMappingStep);
}

mappingBackBtn.addEventListener("click", () => showBulkStep(bulkUploadStep));

mappingConfirmBtn.addEventListener("click", () => {
  // Read selections
  mappingRows.querySelectorAll(".mapping-select").forEach((sel) => {
    bulkMapping[sel.dataset.field] = sel.value || null;
  });

  // Validate required fields
  const missing = BULK_FIELDS
    .filter((f) => f.required && !bulkMapping[f.key])
    .map((f) => f.label);

  if (missing.length) {
    alert(`Please map the required column(s): ${missing.join(", ")}`);
    return;
  }

  buildProspects();
  showPreviewStep();
});

// ════════════════════════════════════════════════════════════════════════════
// BULK — PROSPECT PREVIEW TABLE
// ════════════════════════════════════════════════════════════════════════════

const previewTableBody = document.getElementById("previewTableBody");
const selectAllCheck   = document.getElementById("selectAllCheck");
const previewSubtitle  = document.getElementById("previewSubtitle");
const previewBackBtn   = document.getElementById("previewBackBtn");
const generateAllBtn   = document.getElementById("generateAllBtn");

function buildProspects() {
  bulkProspects = bulkRawRows.map((row) => {
    const p = { selected: true };
    BULK_FIELDS.forEach((field) => {
      const col = bulkMapping[field.key];
      p[field.key] = col ? row[col] || "" : "";
    });
    // Normalize website URL
    if (p.website) p.website = normalizeUrl(p.website);
    // Default service angle
    if (!p.serviceAngle) p.serviceAngle = "Auto-select based on website";
    return p;
  });
}

function showPreviewStep() {
  previewTableBody.innerHTML = "";

  bulkProspects.forEach((prospect, idx) => {
    const tr = document.createElement("tr");
    tr.dataset.idx = idx;
    if (!prospect.selected) tr.classList.add("row-deselected");

    const name = [prospect.firstName, prospect.lastName].filter(Boolean).join(" ") || "—";
    const angle = prospect.serviceAngle === "Auto-select based on website" ? "Auto" : prospect.serviceAngle;

    tr.innerHTML = `
      <td class="col-check"><input type="checkbox" class="row-check" data-idx="${idx}" ${prospect.selected ? "checked" : ""}></td>
      <td>${escapeHtml(name)}</td>
      <td>${escapeHtml(prospect.company || "—")}</td>
      <td class="cell-url">${escapeHtml(prospect.website || "—")}</td>
      <td>${escapeHtml(angle)}</td>
    `;
    previewTableBody.appendChild(tr);
  });

  updatePreviewSubtitle();
  showBulkStep(bulkPreviewStep);
}

function updatePreviewSubtitle() {
  const selected = bulkProspects.filter((p) => p.selected).length;
  const total    = bulkProspects.length;
  previewSubtitle.textContent = `${selected} of ${total} prospect${total !== 1 ? "s" : ""} selected`;
}

// Row checkbox toggle
previewTableBody.addEventListener("change", (e) => {
  if (!e.target.classList.contains("row-check")) return;
  const idx = parseInt(e.target.dataset.idx, 10);
  bulkProspects[idx].selected = e.target.checked;
  e.target.closest("tr").classList.toggle("row-deselected", !e.target.checked);
  selectAllCheck.checked = bulkProspects.every((p) => p.selected);
  updatePreviewSubtitle();
});

selectAllCheck.addEventListener("change", () => {
  bulkProspects.forEach((p) => { p.selected = selectAllCheck.checked; });
  previewTableBody.querySelectorAll(".row-check").forEach((cb) => {
    cb.checked = selectAllCheck.checked;
    cb.closest("tr").classList.toggle("row-deselected", !selectAllCheck.checked);
  });
  updatePreviewSubtitle();
});

previewBackBtn.addEventListener("click", () => showMappingStep());

// ════════════════════════════════════════════════════════════════════════════
// BULK — GENERATION LOOP
// ════════════════════════════════════════════════════════════════════════════

const bulkProgressText  = document.getElementById("bulkProgressText");
const bulkProgressCount = document.getElementById("bulkProgressCount");
const progressFill      = document.getElementById("progressFill");
const bulkAccordion     = document.getElementById("bulkAccordion");
const bulkExportRow     = document.getElementById("bulkExportRow");
const bulkNewBtn        = document.getElementById("bulkNewBtn");

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

generateAllBtn.addEventListener("click", async () => {
  const selected = bulkProspects.filter((p) => p.selected);
  if (!selected.length) {
    alert("No prospects selected. Check at least one row.");
    return;
  }

  const seqLength = document.getElementById("bulkSeqLength").value;

  // Initialize results array (one entry per selected prospect)
  bulkResults = selected.map((prospect) => ({
    prospect,
    status: "queued",
    emails: [],
    intel: null,
    error: null,
  }));

  // Switch to progress view and seed accordion with queued items
  showBulkStep(bulkProgressSection);
  bulkExportRow.classList.add("hidden");
  bulkAccordion.innerHTML = "";
  bulkResults.forEach((_, i) => buildAccordionItem(i));
  updateProgress(0, bulkResults.length);

  // Disable the generate button to prevent double-clicks
  generateAllBtn.disabled = true;
  generateAllBtn.querySelector(".btn-text").textContent = "Generating…";

  let doneCount = 0;

  for (let i = 0; i < bulkResults.length; i++) {
    setAccordionStatus(i, "generating");
    scrollAccordionItemIntoView(i);

    try {
      const prospect = bulkResults[i].prospect;
      const res = await fetch("/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName:     prospect.firstName,
          lastName:      prospect.lastName,
          company:       prospect.company,
          title:         prospect.title,
          website:       prospect.website,
          companySize:   prospect.companySize,
          serviceAngle:  prospect.serviceAngle || "Auto-select based on website",
          context:       prospect.context,
          sequenceLength: seqLength,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Server error ${res.status}`);

      const emails = parseEmails(json.result || "");
      if (!emails.length) throw new Error("No emails returned.");

      bulkResults[i].emails = emails;
      bulkResults[i].intel  = json.intel || null;
      bulkResults[i].status = "done";
      setAccordionStatus(i, "done");
      fillAccordionEmails(i);
    } catch (err) {
      bulkResults[i].error  = err.message || "Unknown error";
      bulkResults[i].status = "failed";
      setAccordionStatus(i, "failed");
      fillAccordionError(i);
    }

    doneCount++;
    updateProgress(doneCount, bulkResults.length);

    // Rate-limit: wait 1.5 s between requests (skip after the last one)
    if (i < bulkResults.length - 1) await delay(1500);
  }

  generateAllBtn.disabled = false;
  generateAllBtn.querySelector(".btn-text").textContent = "Generate All";

  const hasAnyDone = bulkResults.some((r) => r.status === "done");
  if (hasAnyDone) bulkExportRow.classList.remove("hidden");
});

function updateProgress(done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  progressFill.style.width = pct + "%";
  bulkProgressCount.textContent = `${done} / ${total}`;
  if (done === 0) {
    bulkProgressText.textContent = "Starting…";
  } else if (done < total) {
    bulkProgressText.textContent = `Generating sequences…`;
  } else {
    const failed = bulkResults.filter((r) => r.status === "failed").length;
    bulkProgressText.textContent = failed
      ? `Done — ${failed} failed, ${total - failed} succeeded`
      : `All ${total} sequences generated`;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// BULK — ACCORDION
// ════════════════════════════════════════════════════════════════════════════

function buildAccordionItem(idx) {
  const { prospect } = bulkResults[idx];
  const name    = [prospect.firstName, prospect.lastName].filter(Boolean).join(" ") || "Prospect";
  const company = prospect.company || "";

  const item = document.createElement("div");
  item.className = "accordion-item";
  item.id = `accordion-${idx}`;

  item.innerHTML = `
    <div class="accordion-header">
      <div class="accordion-header-left">
        <div>
          <div class="accordion-name">${escapeHtml(name)}</div>
          <div class="accordion-company">${escapeHtml(company)}</div>
        </div>
      </div>
      <div class="accordion-header-right">
        <span class="status-badge status-queued" id="badge-${idx}">Queued</span>
        <span class="accordion-chevron">▼</span>
      </div>
    </div>
    <div class="accordion-body">
      <div class="accordion-body-inner" id="accordion-body-${idx}">
        <div class="accordion-generating-msg">Waiting to start…</div>
      </div>
    </div>
  `;

  // Toggle open/close on header click
  item.querySelector(".accordion-header").addEventListener("click", () => {
    item.classList.toggle("open");
  });

  bulkAccordion.appendChild(item);
}

function setAccordionStatus(idx, status) {
  const badge = document.getElementById(`badge-${idx}`);
  const item  = document.getElementById(`accordion-${idx}`);
  if (!badge || !item) return;

  badge.className = `status-badge status-${status}`;
  const labels = { queued: "Queued", generating: "Generating…", done: "Done", failed: "Failed" };
  badge.textContent = labels[status] || status;

  // Auto-open while generating, auto-close when done/failed (keeps last one open)
  if (status === "generating") {
    item.classList.add("open");
    document.getElementById(`accordion-body-${idx}`).innerHTML =
      `<div class="accordion-generating-msg">Analyzing website and writing emails…</div>`;
  }
}

function fillAccordionEmails(idx) {
  const { emails, intel, prospect } = bulkResults[idx];
  const item = document.getElementById(`accordion-${idx}`);
  const body = document.getElementById(`accordion-body-${idx}`);
  if (!body) return;

  // Collapse after populating
  item.classList.remove("open");

  const allText = emails
    .map((e) => `EMAIL ${e.index}\nSubject: ${e.subject}\n\n${e.body}`)
    .join("\n\n---\n\n");

  let intelHtml = "";
  if (intel && intel.industry) {
    const pills = [intel.industry];
    if (intel.estimatedSize && intel.estimatedSize !== "unknown") pills.push(`~${intel.estimatedSize} employees`);
    if (intel.suggestedServiceAngle) pills.push(intel.suggestedServiceAngle);
    intelHtml = `<div class="intel-banner" style="margin-bottom:14px">
      <span class="intel-label">Website intel</span>
      ${pills.map((p) => `<span class="intel-pill">${escapeHtml(p)}</span>`).join("")}
    </div>`;
  }

  const cardsHtml = emails.map((email) => `
    <div class="email-card">
      <div class="email-card-header">
        <span class="email-label">Email ${email.index}</span>
        <button class="copy-single-btn" data-subject="${escapeHtml(email.subject)}" data-body="${escapeHtml(email.body)}">Copy</button>
      </div>
      <div class="email-subject-row">
        <span class="subject-label">Subject</span>
        <div class="email-subject">${escapeHtml(email.subject)}</div>
      </div>
      <div class="email-body">${escapeHtml(email.body)}</div>
    </div>
  `).join("");

  body.innerHTML = `
    ${intelHtml}
    <div class="accordion-copy-all-row">
      <button class="btn-secondary copy-all-accordion">Copy All</button>
    </div>
    <div class="email-cards">${cardsHtml}</div>
  `;

  // Wire copy-all
  body.querySelector(".copy-all-accordion").addEventListener("click", (e) => {
    copyText(allText, e.currentTarget);
  });

  // Wire individual copy buttons (data attrs hold already-escaped values — decode them)
  body.querySelectorAll(".copy-single-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const subject = btn.getAttribute("data-subject").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#039;/g,"'");
      const bodyTxt = btn.getAttribute("data-body").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#039;/g,"'");
      copyText(`Subject: ${subject}\n\n${bodyTxt}`, e.currentTarget);
    });
  });
}

function fillAccordionError(idx) {
  const body = document.getElementById(`accordion-body-${idx}`);
  const item = document.getElementById(`accordion-${idx}`);
  if (!body) return;
  item.classList.add("open");
  body.innerHTML = `<div class="accordion-error-msg">⚠ ${escapeHtml(bulkResults[idx].error || "Generation failed.")}</div>`;
}

function scrollAccordionItemIntoView(idx) {
  const el = document.getElementById(`accordion-${idx}`);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ════════════════════════════════════════════════════════════════════════════
// BULK — EXCEL EXPORT
// ════════════════════════════════════════════════════════════════════════════

document.getElementById("exportBtn").addEventListener("click", () => {
  const rows = [["Prospect Name", "Company", "Email Number", "Subject Line", "Body"]];

  bulkResults.forEach(({ prospect, emails, status }) => {
    if (status !== "done" || !emails.length) return;
    const name = [prospect.firstName, prospect.lastName].filter(Boolean).join(" ");
    emails.forEach((email) => {
      rows.push([name, prospect.company, email.index, email.subject, email.body]);
    });
  });

  if (rows.length === 1) {
    alert("No completed sequences to export yet.");
    return;
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Set column widths for readability
  ws["!cols"] = [
    { wch: 22 }, // Prospect Name
    { wch: 22 }, // Company
    { wch: 8  }, // Email Number
    { wch: 40 }, // Subject Line
    { wch: 80 }, // Body
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Email Sequences");
  XLSX.writeFile(wb, "intelecom-email-sequences.xlsx");
});

// ════════════════════════════════════════════════════════════════════════════
// BULK — RESET (Upload New List)
// ════════════════════════════════════════════════════════════════════════════

bulkNewBtn.addEventListener("click", () => {
  bulkHeaders   = [];
  bulkRawRows   = [];
  bulkMapping   = {};
  bulkProspects = [];
  bulkResults   = [];
  bulkAccordion.innerHTML = "";
  bulkExportRow.classList.add("hidden");
  showBulkStep(bulkUploadStep);
  window.scrollTo({ top: 0, behavior: "smooth" });
});
