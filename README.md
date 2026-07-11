# GrowEasy CRM CSV Importer

An intelligent, AI-powered CSV import engine that allows users to upload any arbitrary CSV format, preview the content, and dynamically map, clean, and validate headers into a strict, predefined GrowEasy CRM Schema using Google Gemini LLM.

---

## 🚀 Features & Capabilities

- **Intelligent Field Mapping:** Dynamically translates arbitrary source headers (e.g. `Client_Name`, `Contact_Details`) into the fixed target schema.
- **Client-Side CSV Parsing:** Uses `PapaParse` for instant client-side validation, rendering, and structural checks (size limits < 5MB).
- **Interactive UI Preview:** Modern Vanilla CSS UI complete with full horizontal/vertical table scrolling, sticky headers, glassmorphism aesthetics, and native dark mode support.
- **Chunk-Process-Reconcile Pipeline:** Feeds CSV rows in optimized batches of 15 to the LLM to avoid context token blowup.
- **Strict Validations & Error Handling:**
  - Automated skip logic for rows lacking both an email and a mobile number (marked and separated with detailed reasons in a dedicated UI table).
  - Multi-email and multi-mobile parsing (keeps the first occurrence, appends remaining contacts to `crm_note`).
  - Auto-retries failed AI batches gracefully.
- **Dockerized Backend:** Fully configured containerization support for production-ready setups.

---

## 🛠️ Tech Stack

- **Frontend:** Next.js (App Router), React, Lucide Icons, PapaParse (Client-side CSV parser)
- **Backend:** Node.js, Express, Multer (In-memory uploads), Dotenv
- **AI Engine:** Google Gemini Pro (`@google/generative-ai`)
- **Styling:** Premium Vanilla CSS (Responsive variables & glassmorphism card templates)
- **Testing:** Node.js native Test Runner (`node:test`)

---

## 📂 Monorepo Structure

```text
groweasy-csvimporter/
├── frontend/             # Next.js UI Application
│   ├── src/
│   │   ├── app/          # App Router & CSS variables
│   │   └── components/   # CsvUploader, PreviewTable, ResultsView
│   └── package.json
├── backend/              # Express Node Server
│   ├── src/
│   │   ├── services/     # geminiService.js (LLM + Structured Output Schema)
│   │   └── index.js      # API Routes, Multer, Fallbacks
│   ├── Dockerfile
│   ├── package.json
│   └── test_unit.js      # Unit Tests
└── README.md
```

---

## ⚙️ Local Setup Instructions

### Prerequisites
- Node.js (v20 or v22 recommended)
- Google Gemini API Key (Optional; fallback mocks will execute if not provided)

### 1. Environment Configurations
Create a `.env` file in the `backend/` directory:
```bash
PORT=5000
GEMINI_API_KEY=your_gemini_api_key_here
```

### 2. Run the Backend
```bash
cd backend
npm install
npm run dev
```
*The server will boot on `http://localhost:5000`.*

### 3. Run the Frontend
```bash
cd frontend
npm install
npm run dev
```
*The app will boot on `http://localhost:3000`.*

---

## 🧪 Running Tests

We have included native unit tests for the CSV parsing and structural mapping fallbacks. To run them:
```bash
cd backend
node --test test_unit.js
```

---

## 🐳 Docker Deployment (Backend)

Build and run the production backend container:
```bash
cd backend
docker build -t groweasy-backend .
docker run -p 5000:5000 --env GEMINI_API_KEY=your_key groweasy-backend
```

---

## 🧠 AI Prompt Design & Structured Output

To guarantee absolute compliance with the strict enum and layout constraints requested by Section 6 of the specification, we implemented the following strategies:

1. **System Prompt Rules:**
   - **Enums Enforcement:** Explicitly instructs the LLM that `crm_status` must strictly map to one of `GOOD_LEAD_FOLLOW_UP`, `DID_NOT_CONNECT`, `BAD_LEAD`, or `SALE_DONE`. Similarly, `data_source` is locked to one of 5 preset values, or returned as an empty string if unsure.
   - **Multiple Contacts Rule:** Instructs the model to isolate the FIRST email and phone number and move any extra occurrences into the `crm_note` field.
   - **Skip Flagging:** Instructs the model to output `"is_skipped": true` with a detailed `"skip_reason"` for records lacking both contact keys, which the backend uses to segregate them into the failed validation UI table.
2. **SDK Structured JSON Schema:**
   We leveraged Gemini's `responseSchema` configuration option. By specifying a strict JSON schema array directly to the SDK, the model is physically constrained to output well-formed JSON matching our exact type structure.
