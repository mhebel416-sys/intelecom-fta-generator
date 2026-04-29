# In-Telecom FTA Email Generator

A form-based tool for In-Telecom sales reps to generate personalized cold email sequences aimed at booking First Time Appointments (FTAs).

## Features

- Generates 3, 5, or 7-email cold email sequences via Claude AI
- Industry-specific angle auto-selection
- Individual copy button per email + copy-all
- Clean, professional UI in In-Telecom navy
- Runs locally with Express; deploys to Netlify as a serverless function

## Quick Start (Local)

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env
```

Edit `.env` and add your Anthropic API key:

```
ANTHROPIC_API_KEY=sk-ant-...
```

Get a key at [console.anthropic.com](https://console.anthropic.com).

### 3. Start the server

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Deploy to Netlify

### Option A — Netlify CLI

```bash
npm install -g netlify-cli
netlify deploy --prod
```

During deployment, set the environment variable in the Netlify dashboard:
**Site Settings → Environment Variables → Add: `ANTHROPIC_API_KEY`**

### Option B — Connect GitHub repo

1. Push this repo to GitHub
2. Go to [app.netlify.com](https://app.netlify.com) → **Add new site → Import an existing project**
3. Select your repo
4. Build settings are auto-detected from `netlify.toml` (publish: `public`, functions: `netlify/functions`)
5. Add `ANTHROPIC_API_KEY` under **Site Configuration → Environment variables**
6. Deploy

## Project Structure

```
intelecom-fta-generator/
├── .env.example              # Environment variable template
├── .gitignore
├── netlify.toml              # Netlify build + redirect config
├── package.json
├── server.js                 # Express server (local dev)
├── netlify/
│   └── functions/
│       └── generate.js       # Netlify serverless function
└── public/
    ├── index.html            # Frontend UI
    ├── style.css             # Styles (navy #1a3a5c theme)
    └── app.js                # Frontend logic
```

## How It Works

1. Sales rep fills out the prospect form (name, company, industry, etc.)
2. The frontend POSTs to `/generate`
3. On Netlify, `/generate` is redirected to the `generate` serverless function
4. The function calls Claude (`claude-sonnet-4-6`) with a detailed prompt
5. Claude writes industry-specific, FTA-focused cold emails (under 120 words each)
6. The UI renders each email in its own card with copy buttons

## Industry → Service Angle Auto-Select

| Industry | Default Service Angle |
|---|---|
| Healthcare | Cybersecurity |
| Legal / Professional Services | Cybersecurity |
| Auto Dealerships | VoIP / Cloud Communications |
| Manufacturing / Industrial | Managed IT Services |
| Financial Services | Cybersecurity |
| Education | Managed IT Services |
| Construction / Real Estate | Access Control / Surveillance |
| General SMB | Managed IT Services |

You can override the auto-selection in the form.
