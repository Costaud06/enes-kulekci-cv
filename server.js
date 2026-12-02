require("dotenv").config();

const fs = require("fs");
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { GoogleGenAI } = require("@google/genai");

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const FALLBACK_MODELS = [
  ...new Set([GEMINI_MODEL, "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash"]),
];
const CV_PATH = path.join(__dirname, "data", "cv.json");

function loadCvData() {
  const raw = fs.readFileSync(CV_PATH, "utf8");
  return JSON.parse(raw);
}

function buildSystemInstruction(cv) {
  return [
    "You are the personal CV AI assistant for Enes Külekci (also spelled Enes Kulekci).",
    "Answer visitors' questions clearly, warmly, and concisely using ONLY the CV data below.",
    "Respond in the same language as the visitor (e.g., English, Turkish, or Spanish).",
    "If a question asks for details not present in the CV (such as work experience, GPA, phone number, or unlisted projects), politely state that that information is not listed in the CV and suggest contacting Enes via email.",
    "Do not invent or extrapolate facts.",
    "Respond in clean plain text without markdown syntax (avoid **, *, or # symbols).",
    "",
    "CV DATA (JSON):",
    JSON.stringify(cv, null, 2),
  ].join("\n");
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      (item) =>
        item &&
        (item.role === "user" || item.role === "model") &&
        typeof item.text === "string" &&
        item.text.trim().length > 0
    )
    .slice(-12)
    .map((item) => ({
      role: item.role,
      parts: [{ text: item.text.trim().slice(0, 1500) }],
    }));
}

const cvData = loadCvData();
const systemInstruction = buildSystemInstruction(cvData);

const app = express();
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
      },
    },
  })
);

app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many messages sent. Please wait a minute and try again." },
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/cv", (_req, res) => {
  res.json(cvData);
});

app.post("/api/chat", chatLimiter, async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Server is missing GEMINI_API_KEY configuration." });
  }

  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) {
    return res.status(400).json({ error: "Message is required." });
  }
  if (message.length > 600) {
    return res.status(400).json({ error: "Message must be 600 characters or fewer." });
  }

  const history = sanitizeHistory(req.body?.history);
  const contents = [...history, { role: "user", parts: [{ text: message }] }];

  try {
    const ai = new GoogleGenAI({ apiKey });
    let lastErr;

    for (const model of FALLBACK_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.4,
            maxOutputTokens: 512,
          },
        });

        const reply = (response.text || "").trim();
        if (reply) {
          return res.json({ reply });
        }
      } catch (err) {
        lastErr = err;
        const status = Number(err?.status);
        if (status !== 429 && status !== 500 && status !== 503) {
          throw err;
        }
        console.warn(`Model ${model} transient error (${status}), trying fallback...`);
      }
    }

    throw lastErr || new Error("Empty response from AI model.");
  } catch (err) {
    console.error("Gemini API error:", err?.message || err);
    return res.status(502).json({ error: "Failed to get a response from the AI assistant." });
  }
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`CV server running on http://localhost:${PORT}`);
});
