# Enes Külekci — Personal CV & AI Assistant

Personal CV webpage with an integrated Gemini-powered AI chatbot built on Node.js and Express.

## Structure

- `data/cv.json` — Single source of truth for CV content and suggested chat questions
- `public/` — Static HTML, CSS, and client-side JavaScript (CV layout + AI chat drawer)
- `server.js` — Express server serving static assets and `/api/cv`, `/api/health`, `/api/chat`
- `render.yaml` — Render Web Service blueprint

## Local Setup

1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000`.
