(() => {
  const THEME_KEY = "cv-theme";
  const state = {
    cv: null,
    history: [],
    sending: false,
  };

  const els = {
    themeToggle: document.getElementById("theme-toggle"),
    themeIcon: document.getElementById("theme-icon"),
    printBtn: document.getElementById("print-btn"),
    copyEmailBtn: document.getElementById("copy-email-btn"),
    openChatTop: document.getElementById("open-chat-top"),
    heroChatBtn: document.getElementById("hero-chat-btn"),
    chatFab: document.getElementById("chat-fab"),
    chatDrawer: document.getElementById("chat-drawer"),
    chatClose: document.getElementById("chat-close"),
    chatClear: document.getElementById("chat-clear"),
    chatMessages: document.getElementById("chat-messages"),
    chatSuggestions: document.getElementById("chat-suggestions"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    chatSend: document.getElementById("chat-send"),
    year: document.getElementById("year"),
  };

  els.year.textContent = String(new Date().getFullYear());

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    els.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    localStorage.setItem(THEME_KEY, theme);
  }

  const savedTheme = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(savedTheme);

  els.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  els.printBtn.addEventListener("click", () => window.print());

  els.copyEmailBtn.addEventListener("click", async () => {
    const email = state.cv?.contact?.email || "enes.kulekci@hotmail.com";
    try {
      await navigator.clipboard.writeText(email);
      els.copyEmailBtn.textContent = "Copied!";
      setTimeout(() => {
        els.copyEmailBtn.textContent = "Copy Email";
      }, 1800);
    } catch {
      els.copyEmailBtn.textContent = email;
    }
  });

  function setChatOpen(open) {
    els.chatDrawer.hidden = !open;
    els.chatFab.setAttribute("aria-expanded", String(open));
    if (open) {
      els.chatInput.focus();
    }
  }

  els.chatFab.addEventListener("click", () => setChatOpen(els.chatDrawer.hidden));
  els.openChatTop.addEventListener("click", () => setChatOpen(true));
  els.heroChatBtn.addEventListener("click", () => setChatOpen(true));
  els.chatClose.addEventListener("click", () => setChatOpen(false));

  function appendMessage(role, text) {
    const div = document.createElement("div");
    div.className = role === "user" ? "msg msg-user" : role === "error" ? "msg msg-error" : "msg msg-bot";
    div.textContent = text;
    els.chatMessages.appendChild(div);
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
    return div;
  }

  function resetChat() {
    state.history = [];
    els.chatMessages.replaceChildren();
    appendMessage(
      "bot",
      "Hi! I'm Enes Külekci's CV assistant. Ask me about his Boğaziçi University education, languages, interests, sports achievements, or contact info."
    );
    renderSuggestions();
  }

  els.chatClear.addEventListener("click", resetChat);

  function renderSuggestions() {
    const questions = state.cv?.suggestedQuestions || [];
    els.chatSuggestions.replaceChildren();
    for (const q of questions) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "suggestion-chip";
      btn.textContent = q;
      btn.addEventListener("click", () => sendQuestion(q));
      els.chatSuggestions.appendChild(btn);
    }
  }

  async function sendQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || state.sending) return;

    state.sending = true;
    els.chatInput.value = "";
    els.chatInput.disabled = true;
    els.chatSend.disabled = true;
    els.chatSuggestions.replaceChildren();

    appendMessage("user", trimmed);
    const thinkingEl = appendMessage("bot", "Thinking...");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: state.history,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Unable to reach the AI assistant right now.");
      }

      const reply = data.reply || "I could not generate a response.";
      thinkingEl.textContent = reply;
      state.history.push({ role: "user", text: trimmed });
      state.history.push({ role: "model", text: reply });
      if (state.history.length > 12) {
        state.history = state.history.slice(-12);
      }
    } catch (err) {
      thinkingEl.remove();
      appendMessage("error", err.message || "Something went wrong. Please try again.");
    } finally {
      state.sending = false;
      els.chatInput.disabled = false;
      els.chatSend.disabled = false;
      els.chatInput.focus();
    }
  }

  els.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendQuestion(els.chatInput.value);
  });

  function renderCV(cv) {
    state.cv = cv;
    document.getElementById("hero-name").textContent = cv.name;
    document.getElementById("hero-headline").textContent = cv.headline;
    document.getElementById("hero-pitch").textContent = cv.pitch;
    document.getElementById("hero-locations").textContent = cv.contact.locations.join(" · ");

    const heroPhoto = document.getElementById("hero-photo");
    if (heroPhoto && cv.photo) {
      heroPhoto.src = cv.photo;
      heroPhoto.alt = cv.name;
    }

    const emailLink = document.getElementById("hero-email-link");
    emailLink.href = `mailto:${cv.contact.email}`;
    emailLink.textContent = `Email: ${cv.contact.email}`;

    const eduList = document.getElementById("education-list");
    eduList.replaceChildren();
    for (const edu of cv.education) {
      const card = document.createElement("article");
      card.className = "sub-card";

      const top = document.createElement("div");
      top.className = "edu-top";
      const h3 = document.createElement("h3");
      h3.textContent = edu.institution;
      const period = document.createElement("span");
      period.className = "edu-period";
      period.textContent = edu.period;
      top.append(h3, period);

      const deg = document.createElement("div");
      deg.className = "edu-degree";
      deg.textContent = edu.degree;

      const meta = document.createElement("div");
      meta.className = "edu-meta";
      meta.textContent = `${edu.status} · ${edu.location}`;

      const ul = document.createElement("ul");
      ul.className = "bullet-list";
      for (const item of edu.highlights || []) {
        const li = document.createElement("li");
        li.textContent = item;
        ul.appendChild(li);
      }

      card.append(top, deg, meta, ul);
      eduList.appendChild(card);
    }

    const langList = document.getElementById("languages-list");
    langList.replaceChildren();
    for (const lang of cv.languages) {
      const row = document.createElement("div");
      row.className = "lang-row";

      const meta = document.createElement("div");
      meta.className = "lang-meta";
      const nameSpan = document.createElement("span");
      nameSpan.className = "lang-name";
      nameSpan.textContent = lang.name;
      const levelSpan = document.createElement("span");
      levelSpan.className = "lang-level";
      levelSpan.textContent = lang.cefr === lang.level ? lang.level : `${lang.cefr} · ${lang.level}`;
      meta.append(nameSpan, levelSpan);

      const track = document.createElement("div");
      track.className = "progress-track";
      const fill = document.createElement("div");
      fill.className = "progress-fill";
      fill.style.width = `${Math.max(0, Math.min(100, lang.percent || 50))}%`;
      track.appendChild(fill);

      row.append(meta, track);
      langList.appendChild(row);
    }

    const interestsGrid = document.getElementById("interests-grid");
    interestsGrid.replaceChildren();
    for (const item of cv.interests) {
      const card = document.createElement("article");
      card.className = "sub-card";
      const h3 = document.createElement("h3");
      h3.className = "mini-card-title";
      h3.textContent = item.title;
      const p = document.createElement("p");
      p.className = "mini-card-desc";
      p.textContent = item.description;
      card.append(h3, p);
      interestsGrid.appendChild(card);
    }

    const sportsGrid = document.getElementById("sports-grid");
    sportsGrid.replaceChildren();
    for (const item of cv.sportsAndActivities) {
      const card = document.createElement("article");
      card.className = "sub-card";
      const badge = document.createElement("span");
      badge.className = "tag-badge";
      badge.textContent = item.category;
      const h3 = document.createElement("h3");
      h3.className = "mini-card-title";
      h3.textContent = item.title;
      const p = document.createElement("p");
      p.className = "mini-card-desc";
      p.textContent = item.description;
      card.append(badge, h3, p);
      sportsGrid.appendChild(card);
    }
  }

  async function init() {
    try {
      const res = await fetch("/api/cv");
      if (res.ok) {
        const cv = await res.json();
        renderCV(cv);
      }
    } catch {
      // Static HTML fallback remains visible if /api/cv fails
    }
    resetChat();
  }

  init();
})();
