# Suchitra Academy Assistant (MERN + OpenRouter/OpenAI)

A role-aware MERN Retrieval-Augmented Generation (RAG) web application, CLI, and automated evaluation suite answering natural-language questions strictly from the 107-page *Suchitra Academy School Policies* PDF with citations.

## Key Design Decisions & Why
1. **Layout-Aware Table Extraction (`pdf-parse` Coordinate Grid Reconstruction):** Multi-column tables (OPEX/CAPEX purchase schedules, Recruitment TAT matrices, Process Steps) are reconstructed using `(x, y)` glyph coordinates into structured Markdown pipe tables (`| Col 1 | Col 2 |`) and chunked along row boundaries so row-column relationships remain intact.
2. **True Hybrid Retrieval (Dense Vector Embeddings + BM25 + Fuzzy/Synonym Matching):** Combines OpenRouter/OpenAI dense vector embeddings (`openai/text-embedding-3-small`) with lexical BM25, typo recovery, and domain synonym expansion, with automatic fallback to BM25-only if embedding quota is unavailable.
3. **3-Role Portal (`admin`, `staff`, `parent`) & Escalation Inbox:** Fresh session start on every login, separate per-user history drawer, dark/light mode toggle, voice input/read-aloud, and connected `academy@suchitra.in` escalation inbox in the Admin Dashboard.

## What Works Well
- Preserves multi-column table rows (pages 50, 91–106) and handles both exact keyword lookups and paraphrased natural-language queries with Policy/Section/Page citations.
- Real-time Admin Escalation Inbox tracking every email submitted by parents and staff.

## What Doesn't Work & Why
- **Image-Embedded Tables (e.g., Page 91 Review Forum graphic):** Rasterized images inside the PDF require OCR (`tesseract.js`) if text is not stored as vector glyphs.
- **Direct SMTP Without Credentials:** Uses `mailto:` fallback unless `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are configured in `.env`.

## What I'd Change With More Time
- Add OCR preprocessing for embedded table screenshots and a cross-encoder reranker on top of hybrid dense + BM25 results.

## Quick Start
1. **Backend:** `cd backend && npm install`, copy `.env.example` to `.env` (add `OPENROUTER_API_KEY`), place `Suchitra Academy Policies (REVISED).pdf` at `backend/data/policies.pdf`, run `npm run ingest`, then `npm start`.
2. **Frontend:** `cd frontend && npm install && npm run dev` (Single Demo Login: `demo@suchitra.in` / `Suchitra@2026`).
3. **CLI & Eval:** `cd backend && npm run cli` or `npm run eval`.
