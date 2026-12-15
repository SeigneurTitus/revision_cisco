document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "ccna_srwe_progress_v1";
  const THEME_KEY = "ccna_srwe_theme";

  // ==================== ÉTAT DE L'APPLICATION ====================
  let progress = loadProgress();
  let currentModule = null;
  let activeBlockFilter = "all";
  let searchQuery = "";

  // État Flashcards
  let fcDeck = [];
  let fcIndex = 0;

  // État Quiz
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;

  // État Cas Pratique (Terminal CLI)
  let labState = null;

  // Références DOM
  const dashboardView = document.getElementById("dashboard-view");
  const moduleView = document.getElementById("module-view");
  const modulesGrid = document.getElementById("modules-grid");
  const searchInput = document.getElementById("search-input");
  const filterBar = document.getElementById("filter-bar");

  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");

  // ==================== INJECTION ONGLET & STYLES LAB CLI ====================
  function ensureLabTabSetup() {
    if (!document.getElementById("cli-lab-styles")) {
      const style = document.createElement("style");
      style.id = "cli-lab-styles";
      style.textContent = `
        .lab-layout { display: grid; grid-template-columns: 1fr 1.35fr; gap: 20px; align-items: start; }
        @media (max-width: 900px) { .lab-layout { grid-template-columns: 1fr; } }
        .lab-card { background: var(--bg-card, var(--card-bg, var(--surface, #ffffff))); color: var(--text-main, var(--text, #0f172a)); border: 1px solid var(--border, var(--border-color, #e2e8f0)); border-radius: 12px; padding: 20px; }
        [data-theme="dark"] .lab-card { background: var(--bg-card, var(--card-bg, var(--surface, #111827))); color: var(--text-main, var(--text, #f1f5f9)); border-color: var(--border, var(--border-color, #1e293b)); }
        .lab-scenario { margin: 10px 0 16px; line-height: 1.55; color: var(--text-muted, #64748b); font-size: 0.95rem; }
        [data-theme="dark"] .lab-scenario { color: var(--text-muted, #94a3b8); }
        .lab-steps { list-style: none; padding: 0; margin: 0 0 16px; display: flex; flex-direction: column; gap: 10px; }
        .lab-step { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border, var(--border-color, #cbd5e1)); font-size: 0.9rem; transition: all 0.2s; }
        [data-theme="dark"] .lab-step { border-color: #1e293b; }
        .lab-step.done { background: rgba(16, 185, 129, 0.14); border-color: #10b981; }
        .lab-step.current { border-color: #0284c7; background: rgba(2, 132, 199, 0.12); }
        .lab-step-icon { font-size: 1rem; line-height: 1.3; }
        .lab-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
        .lab-hint-box { margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: rgba(245, 158, 11, 0.14); border-left: 3px solid #f59e0b; font-size: 0.88rem; }
        .lab-solution-box { margin-top: 12px; background: #0b1120; color: #e2e8f0; padding: 12px; border-radius: 8px; border: 1px solid #1e293b; font-family: monospace; font-size: 0.85rem; white-space: pre-wrap; }
        .ios-terminal { background: #0b1120; color: #e2e8f0; border-radius: 12px; border: 1px solid #1e293b; overflow: hidden; font-family: "Fira Code", "Cascadia Code", Consolas, monospace; box-shadow: 0 10px 25px rgba(0,0,0,0.25); }
        .ios-term-bar { background: #1e293b; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; color: #94a3b8; }
        .ios-dots { display: flex; gap: 6px; }
        .ios-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
        .ios-term-output { height: 340px; overflow-y: auto; padding: 14px; font-size: 0.88rem; line-height: 1.5; display: flex; flex-direction: column; gap: 4px; }
        .ios-line-cmd { color: #f8fafc; }
        .ios-line-ok { color: #34d399; }
        .ios-line-err { color: #f87171; }
        .ios-line-info { color: #38bdf8; }
        .ios-input-row { display: flex; align-items: center; gap: 8px; padding: 10px 14px; background: #0f172a; border-top: 1px solid #1e293b; }
        .ios-prompt { color: #38bdf8; font-weight: 600; font-size: 0.88rem; white-space: nowrap; }
        .ios-input { flex: 1; background: transparent; border: none; outline: none; color: #f8fafc; font-family: inherit; font-size: 0.88rem; }
      `;
      document.head.appendChild(style);
    }

    if (!document.querySelector('.tab-btn[data-tab="lab"]')) {
      const refBtn = document.querySelector('.tab-btn[data-tab="quiz"]');
      if (refBtn && refBtn.parentElement) {
        const existingBadge = document.getElementById("tab-quiz-score");
        const badgeClass = existingBadge ? existingBadge.className : "tab-badge";
        const labBtn = document.createElement("button");
        labBtn.className = "tab-btn";
        labBtn.dataset.tab = "lab";
        labBtn.innerHTML = `💻 Cas Pratique <span class="${badgeClass}" id="tab-lab-status">CLI</span>`;
        labBtn.addEventListener("click", () => switchTab("lab"));
        refBtn.parentElement.appendChild(labBtn);
      }
    }

    if (!document.getElementById("tab-lab")) {
      const quizPanel = document.getElementById("tab-quiz");
      if (quizPanel && quizPanel.parentElement) {
        const labPanel = document.createElement("div");
        labPanel.id = "tab-lab";
        labPanel.className = "tab-panel hidden";
        quizPanel.parentElement.appendChild(labPanel);
      }
    }
  }

  // ==================== GESTION DU THÈME (DARK MODE) ====================
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || "light";
    applyTheme(saved);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    localStorage.setItem(THEME_KEY, theme);
  }

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // ==================== PERSISTANCE (LOCALSTORAGE) ====================
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed.completedLabs) parsed.completedLabs = [];
        return parsed;
      }
    } catch (e) {
      console.warn("Erreur lecture localStorage", e);
    }
    return { completedModules: [], completedLabs: [], quizScores: {}, masteredCards: {} };
  }

  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }

  // ==================== TABLEAU DE BORD ====================
  function renderDashboard() {
    dashboardView.classList.remove("hidden");
    moduleView.classList.add("hidden");
    currentModule = null;

    const totalModules = SRWE_MODULES.length;
    const completedCount = progress.completedModules.length;
    const percent = Math.round((completedCount / totalModules) * 100);

    document.getElementById("global-progress-text").textContent = `${percent}%`;
    document.getElementById("global-progress-fill").style.width = `${percent}%`;
    document.getElementById("stat-modules").textContent = `${completedCount} / ${totalModules}`;

    const scoreValues = Object.values(progress.quizScores);
    const avgEl = document.getElementById("stat-quiz-avg");
    if (scoreValues.length > 0) {
      const avg = Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length);
      avgEl.textContent = `${avg}%`;
    } else {
      avgEl.textContent = "—";
    }

    const totalCards = SRWE_MODULES.reduce((acc, m) => acc + (m.flashcards ? m.flashcards.length : 0), 0);
    const masteredCount = Object.values(progress.masteredCards).reduce((acc, arr) => acc + arr.length, 0);
    document.getElementById("stat-flashcards").textContent = `${masteredCount} / ${totalCards}`;

    renderModuleCards();
  }

  function renderModuleCards() {
    const filtered = SRWE_MODULES.filter((mod) => {
      const matchBlock = activeBlockFilter === "all" || String(mod.block) === activeBlockFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch = !q || mod.title.toLowerCase().includes(q) || mod.subtitle.toLowerCase().includes(q) || `module ${mod.id}`.includes(q);
      return matchBlock && matchSearch;
    });

    if (filtered.length === 0) {
      modulesGrid.innerHTML = `<p class="subtitle">Aucun module ne correspond à ta recherche.</p>`;
      return;
    }

    modulesGrid.innerHTML = filtered.map((mod) => {
      const isDone = progress.completedModules.includes(mod.id);
      const bestScore = progress.quizScores[mod.id];
      const labDone = (progress.completedLabs || []).includes(mod.id);

      let statusHtml = `<span class="status-pill status-todo">À réviser</span>`;
      if (mod.comingSoon) statusHtml = `<span class="status-pill status-soon">À ajouter</span>`;
      else if (isDone) statusHtml = `<span class="status-pill status-done">✓ Validé</span>`;

      const labBadge = mod.lab ? ` • 💻 TP${labDone ? " ✓" : ""}` : "";
      const metaLeft = mod.comingSoon
        ? `Prêt pour js_module.js`
        : `🗂️ ${mod.flashcards.length} cartes • 🎯 ${mod.quiz.length} QCM${labBadge}`;

      const metaRight = bestScore !== undefined ? `Meilleur score : <strong>${bestScore}%</strong>` : "";

      return `
        <article class="module-card ${mod.comingSoon ? "locked" : ""}" data-id="${mod.id}">
          <div class="card-top">
            <span class="badge">Module ${mod.id}</span>
            ${statusHtml}
          </div>
          <h3>${mod.title}</h3>
          <p>${mod.subtitle}</p>
          <div class="card-meta">
            <span>${metaLeft}</span>
            <span>${metaRight}</span>
          </div>
        </article>
      `;
    }).join("");

    document.querySelectorAll(".module-card:not(.locked)").forEach((card) => {
      card.addEventListener("click", () => openModule(Number(card.dataset.id)));
    });
  }

  // ==================== ESPACE MODULE ====================
  function openModule(id) {
    currentModule = SRWE_MODULES.find((m) => m.id === id);
    if (!currentModule || currentModule.comingSoon) return;

    ensureLabTabSetup();

    dashboardView.classList.add("hidden");
    moduleView.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });

    document.getElementById("module-badge").textContent = `Module ${currentModule.id} • ${currentModule.blockName}`;
    document.getElementById("module-title").textContent = currentModule.title;
    document.getElementById("module-subtitle").textContent = currentModule.subtitle;

    const labBtn = document.querySelector('.tab-btn[data-tab="lab"]');
    if (labBtn) labBtn.classList.toggle("hidden", !currentModule.lab);

    updateCompleteButton();
    updateTabBadges();
    renderSummary();
    initFlashcards();
    initQuiz();
    if (currentModule.lab) initLab();
    switchTab("summary");
  }

  function updateCompleteButton() {
    const btn = document.getElementById("btn-toggle-complete");
    const isDone = progress.completedModules.includes(currentModule.id);
    btn.classList.toggle("completed", isDone);
    btn.textContent = isDone ? "✓ Module validé" : "✓ Marquer comme révisé";
  }

  function updateTabBadges() {
    document.getElementById("tab-fc-count").textContent = currentModule.flashcards.length;
    const score = progress.quizScores[currentModule.id];
    document.getElementById("tab-quiz-score").textContent = score !== undefined ? `${score}%` : `${currentModule.quiz.length} Q`;

    const labBadge = document.getElementById("tab-lab-status");
    if (labBadge && currentModule.lab) {
      const done = (progress.completedLabs || []).includes(currentModule.id);
      labBadge.textContent = done ? "✓" : "CLI";
    }
  }

  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    if (tabName === "lab") {
      const input = document.getElementById("ios-cli-input");
      if (input) input.focus();
    }
  }

  // ==================== ONGLET 1 : FICHE DE SYNTHÈSE ====================
  function renderSummary() {
    const container = document.getElementById("tab-summary");
    container.innerHTML = currentModule.sections.map((sec, idx) => {
      const pointsHtml = sec.points
        ? `<ul class="summary-list">${sec.points.map((p) => `<li>${p}</li>`).join("")}</ul>`
        : "";

      const schemaHtml = sec.schema
        ? `
          <div class="schema-box">
            <div class="schema-title">📐 ${sec.schema.title}</div>
            <div class="schema-flow">
              ${sec.schema.nodes.map((n, i) => `
                <div class="schema-node ${n.highlight ? "highlight" : ""}">
                  <strong>${n.title}</strong>
                  <span>${n.sub}</span>
                </div>
                ${i < sec.schema.nodes.length - 1 ? `<span class="schema-arrow">→</span>` : ""}
              `).join("")}
            </div>
          </div>
        `
        : "";

      const tableHtml = sec.table
        ? `
          <div class="table-wrap">
            <table class="recap-table">
              <thead><tr>${sec.table.headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
              <tbody>
                ${sec.table.rows.map((r) => `<tr>${r.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}
              </tbody>
            </table>
          </div>
        `
        : "";

      const cliHtml = sec.cli
        ? `
          <div class="cli-wrapper">
            <div class="cli-header">
              <span>${sec.cliTitle || "Cisco IOS CLI"}</span>
              <button class="copy-btn" data-cli-idx="${idx}">Copier</button>
            </div>
            <pre class="cli-code"><code>${escapeHtml(sec.cli)}</code></pre>
          </div>
        `
        : "";

      const tipHtml = sec.tip ? `<div class="exam-tip">💡 ${sec.tip}</div>` : "";

      return `
        <section class="summary-section">
          <h2>${sec.heading}</h2>
          ${pointsHtml}
          ${schemaHtml}
          ${tableHtml}
          ${cliHtml}
          ${tipHtml}
        </section>
      `;
    }).join("");

    container.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const text = currentModule.sections[Number(btn.dataset.cliIdx)].cli;
        navigator.clipboard.writeText(text).then(() => {
          btn.textContent = "Copié ✓";
          setTimeout(() => (btn.textContent = "Copier"), 1800);
        });
      });
    });
  }

  // ==================== ONGLET 2 : FLASHCARDS INTERACTIVES ====================
  function initFlashcards() {
    fcDeck = currentModule.flashcards.map((card, originalIndex) => ({ ...card, originalIndex }));
    fcIndex = 0;
    renderFlashcard();
  }

  function renderFlashcard() {
    const container = document.getElementById("tab-flashcards");
    const card = fcDeck[fcIndex];
    const masteredList = progress.masteredCards[currentModule.id] || [];
    const isMastered = masteredList.includes(card.originalIndex);

    container.innerHTML = `
      <div class="fc-container">
        <div class="fc-topbar">
          <span>Carte <strong>${fcIndex + 1} / ${fcDeck.length}</strong></span>
          <span>Maîtrisées : <strong>${masteredList.length} / ${fcDeck.length}</strong></span>
        </div>

        <div class="fc-scene" id="fc-scene">
          <div class="fc-card" id="fc-card">
            <div class="fc-face fc-front">
              <span class="fc-tag">Question • Recto</span>
              <p class="fc-question">${escapeHtml(card.front)}</p>
              <span class="fc-hint">Clique sur la carte pour voir la réponse</span>
            </div>
            <div class="fc-face fc-back">
              <span class="fc-tag">Réponse • Verso</span>
              <p class="fc-answer">${escapeHtml(card.back).replace(/\n/g, "<br>")}</p>
              <span class="fc-hint">Clique pour retourner</span>
            </div>
          </div>
        </div>

        <div class="fc-controls">
          <div class="fc-nav">
            <button class="btn-secondary" id="fc-prev">← Précédente</button>
            <button class="btn-secondary" id="fc-next">Suivante →</button>
          </div>
          <div class="fc-nav">
            <button class="btn-secondary" id="fc-shuffle" title="Mélanger les cartes">🔀 Mélanger</button>
            <button class="btn-outline ${isMastered ? "completed" : ""}" id="fc-master">
              ${isMastered ? "✓ Maîtrisée" : "Marquer maîtrisée"}
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("fc-scene").addEventListener("click", () => {
      document.getElementById("fc-card").classList.toggle("flipped");
    });

    document.getElementById("fc-prev").addEventListener("click", () => {
      fcIndex = (fcIndex - 1 + fcDeck.length) % fcDeck.length;
      renderFlashcard();
    });

    document.getElementById("fc-next").addEventListener("click", () => {
      fcIndex = (fcIndex + 1) % fcDeck.length;
      renderFlashcard();
    });

    document.getElementById("fc-shuffle").addEventListener("click", () => {
      fcDeck.sort(() => Math.random() - 0.5);
      fcIndex = 0;
      renderFlashcard();
    });

    document.getElementById("fc-master").addEventListener("click", () => {
      if (!progress.masteredCards[currentModule.id]) {
        progress.masteredCards[currentModule.id] = [];
      }
      const list = progress.masteredCards[currentModule.id];
      const pos = list.indexOf(card.originalIndex);
      if (pos === -1) list.push(card.originalIndex);
      else list.splice(pos, 1);

      saveProgress();
      renderFlashcard();
    });
  }

  // ==================== ONGLET 3 : MODE QUIZ ====================
  function initQuiz() {
    quizIndex = 0;
    quizScore = 0;
    quizAnswered = false;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const container = document.getElementById("tab-quiz");
    const questions = currentModule.quiz;
    const q = questions[quizIndex];
    const pct = Math.round((quizIndex / questions.length) * 100);
    const letters = ["A", "B", "C", "D"];

    container.innerHTML = `
      <div class="quiz-card">
        <div class="quiz-meta">
          <span>Question <strong>${quizIndex + 1} / ${questions.length}</strong></span>
          <span>Score actuel : <strong>${quizScore}</strong></span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${pct}%;"></div>
        </div>

        <p class="quiz-question">${escapeHtml(q.question)}</p>

        <div class="quiz-options">
          ${q.options.map((opt, idx) => `
            <button class="quiz-opt" data-idx="${idx}">
              <span class="opt-letter">${letters[idx]}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join("")}
        </div>

        <div id="quiz-feedback" class="hidden"></div>

        <div class="quiz-footer">
          <button id="quiz-next" class="btn-primary hidden">
            ${quizIndex < questions.length - 1 ? "Question suivante →" : "Voir mon score final"}
          </button>
        </div>
      </div>
    `;

    quizAnswered = false;

    container.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.addEventListener("click", () => handleQuizAnswer(Number(btn.dataset.idx)));
    });

    document.getElementById("quiz-next").addEventListener("click", () => {
      if (quizIndex < questions.length - 1) {
        quizIndex++;
        renderQuizQuestion();
      } else {
        renderQuizResult();
      }
    });
  }

  function handleQuizAnswer(selectedIdx) {
    if (quizAnswered) return;
    quizAnswered = true;

    const q = currentModule.quiz[quizIndex];
    const isCorrect = selectedIdx === q.answer;
    if (isCorrect) quizScore++;

    document.querySelectorAll(".quiz-opt").forEach((btn) => {
      const idx = Number(btn.dataset.idx);
      btn.disabled = true;
      if (idx === q.answer) btn.classList.add("correct");
      else if (idx === selectedIdx && !isCorrect) btn.classList.add("wrong");
    });

    const fb = document.getElementById("quiz-feedback");
    fb.className = `quiz-explanation ${isCorrect ? "is-correct" : "is-wrong"}`;
    fb.innerHTML = `<strong>${isCorrect ? "✓ Bonne réponse !" : "✗ Mauvaise réponse."}</strong> ${escapeHtml(q.explanation)}`;

    document.getElementById("quiz-next").classList.remove("hidden");
  }

  function renderQuizResult() {
    const total = currentModule.quiz.length;
    const pct = Math.round((quizScore / total) * 100);
    const passed = pct >= 80;

    const prevBest = progress.quizScores[currentModule.id] || 0;
    if (pct >= prevBest) progress.quizScores[currentModule.id] = pct;

    if (passed && !progress.completedModules.includes(currentModule.id)) {
      progress.completedModules.push(currentModule.id);
      updateCompleteButton();
    }
    saveProgress();
    updateTabBadges();

    const container = document.getElementById("tab-quiz");
    container.innerHTML = `
      <div class="quiz-card quiz-result">
        <div class="score-circle ${passed ? "passed" : ""}">
          <strong>${pct}%</strong>
          <span>${quizScore} / ${total}</span>
        </div>
        <h2>${passed ? "Excellent travail ! Module validé 🎉" : "Continue de réviser 💪"}</h2>
        <p class="subtitle" style="margin-top: 8px;">
          ${passed
            ? "Tu as dépassé le seuil Cisco (80%). Ce module est automatiquement marqué comme validé."
            : "L'objectif Cisco est d'au moins 80%. Relis la fiche de synthèse et retente ta chance !"}
        </p>
        <div class="result-actions">
          <button class="btn-secondary" id="btn-review-sheet">📖 Relire la fiche</button>
          <button class="btn-primary" id="btn-retry-quiz">↺ Recommencer le quiz</button>
        </div>
      </div>
    `;

    document.getElementById("btn-review-sheet").addEventListener("click", () => switchTab("summary"));
    document.getElementById("btn-retry-quiz").addEventListener("click", () => initQuiz());
  }

  // ==================== ONGLET 4 : CAS PRATIQUE CLI CISCO IOS ====================
  function initLab() {
    const lab = currentModule.lab;
    if (!lab) return;

    const stepsClone = lab.steps.map((s) => ({
      ...s,
      commands: s.commands.map((c) => ({ ...c, completed: false }))
    }));

    labState = {
      deviceName: lab.deviceName || "Switch",
      mode: ">",
      context: null,
      steps: stepsClone,
      history: [],
      historyIdx: -1,
      showHint: false,
      showSolution: false,
      logs: [
        { type: "info", text: `Console Cisco IOS prête. Tape tes commandes ci-dessous (ou "?" pour l'aide).` }
      ]
    };

    renderLab();
  }

  function getCurrentPrompt() {
    return `${labState.deviceName}${labState.mode}`;
  }

  function getFirstPendingStep() {
    return labState.steps.find((st) => st.commands.some((c) => !c.completed)) || null;
  }

  function renderLab() {
    const container = document.getElementById("tab-lab");
    const lab = currentModule.lab;
    if (!container || !lab || !labState) return;

    const totalCmds = labState.steps.reduce((acc, s) => acc + s.commands.length, 0);
    const doneCmds = labState.steps.reduce((acc, s) => acc + s.commands.filter((c) => c.completed).length, 0);
    const allDone = doneCmds === totalCmds;
    const pendingStep = getFirstPendingStep();

    container.innerHTML = `
      <div class="lab-layout">
        <div class="lab-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <h2 style="margin:0; font-size:1.15rem;">${escapeHtml(lab.title)}</h2>
            <span class="badge">${doneCmds} / ${totalCmds} cmd</span>
          </div>
          <p class="lab-scenario">${escapeHtml(lab.scenario)}</p>

          <ul class="lab-steps">
            ${labState.steps.map((st) => {
              const stepDone = st.commands.every((c) => c.completed);
              const isCurrent = !stepDone && pendingStep === st;
              return `
                <li class="lab-step ${stepDone ? "done" : ""} ${isCurrent ? "current" : ""}">
                  <span class="lab-step-icon">${stepDone ? "✅" : isCurrent ? "▶️" : "⬜"}</span>
                  <span>${escapeHtml(st.label)}</span>
                </li>
              `;
            }).join("")}
          </ul>

          ${allDone ? `<div class="quiz-explanation is-correct" style="margin-bottom:12px;"><strong>🎉 Cas pratique réussi !</strong> Toutes les commandes Cisco IOS ont été validées avec succès.</div>` : ""}

          <div class="lab-actions">
            <button class="btn-secondary" id="lab-btn-hint">${labState.showHint ? "Masquer l'indice" : "💡 Indice"}</button>
            <button class="btn-secondary" id="lab-btn-sol">${labState.showSolution ? "Masquer le corrigé" : "👁️ Corrigé"}</button>
            <button class="btn-outline" id="lab-btn-reset">↺ Réinitialiser</button>
          </div>

          ${labState.showHint && pendingStep ? `<div class="lab-hint-box"><strong>Indice étape en cours :</strong> ${escapeHtml(pendingStep.hint)}</div>` : ""}
          ${labState.showSolution ? `<div class="lab-solution-box">${escapeHtml(lab.solution)}</div>` : ""}
        </div>

        <div class="ios-terminal" id="ios-terminal-box">
          <div class="ios-term-bar">
            <div class="ios-dots">
              <span class="ios-dot" style="background:#ef4444;"></span>
              <span class="ios-dot" style="background:#f59e0b;"></span>
              <span class="ios-dot" style="background:#10b981;"></span>
            </div>
            <span>Cisco IOS CLI — ${escapeHtml(labState.deviceName)}</span>
            <span>Mode : ${escapeHtml(labState.mode)}</span>
          </div>

          <div class="ios-term-output" id="ios-term-output">
            ${labState.logs.map((entry) => `<div class="ios-line-${entry.type}">${escapeHtml(entry.text)}</div>`).join("")}
          </div>

          <div class="ios-input-row">
            <span class="ios-prompt">${escapeHtml(getCurrentPrompt())}</span>
            <input type="text" id="ios-cli-input" class="ios-input" placeholder="Tape une commande Cisco IOS et appuie sur Entrée..." autocomplete="off" spellcheck="false" />
          </div>
        </div>
      </div>
    `;

    const outEl = document.getElementById("ios-term-output");
    outEl.scrollTop = outEl.scrollHeight;

    const inputEl = document.getElementById("ios-cli-input");
    inputEl.focus();

    document.getElementById("ios-terminal-box").addEventListener("click", () => inputEl.focus());

    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        handleLabCommand(inputEl.value);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (labState.history.length > 0 && labState.historyIdx < labState.history.length - 1) {
          labState.historyIdx++;
          inputEl.value = labState.history[labState.history.length - 1 - labState.historyIdx];
        }
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (labState.historyIdx > 0) {
          labState.historyIdx--;
          inputEl.value = labState.history[labState.history.length - 1 - labState.historyIdx];
        } else {
          labState.historyIdx = -1;
          inputEl.value = "";
        }
      }
    });

    document.getElementById("lab-btn-hint").addEventListener("click", () => {
      labState.showHint = !labState.showHint;
      renderLab();
    });

    document.getElementById("lab-btn-sol").addEventListener("click", () => {
      labState.showSolution = !labState.showSolution;
      renderLab();
    });

    document.getElementById("lab-btn-reset").addEventListener("click", () => initLab());
  }

  function handleLabCommand(rawInput) {
    const cmd = rawInput.trim();
    const promptBefore = getCurrentPrompt();
    if (!cmd) return;

    labState.history.push(cmd);
    labState.historyIdx = -1;
    labState.logs.push({ type: "cmd", text: `${promptBefore} ${cmd}` });

    if (/^(clear|cls)$/i.test(cmd)) {
      labState.logs = [];
      renderLab();
      return;
    }

    if (cmd === "?" || /^help$/i.test(cmd)) {
      const pending = getFirstPendingStep();
      labState.logs.push({
        type: "info",
        text: pending
          ? `Aide (${labState.mode}) : ${pending.hint}`
          : "Toutes les étapes de ce cas pratique sont déjà validées !"
      });
      renderLab();
      return;
    }

    if (/^exit$/i.test(cmd)) {
      if (["(config-if)#", "(config-if-range)#", "(config-subif)#", "(config-vlan)#", "(config-line)#"].includes(labState.mode)) {
        labState.mode = "(config)#";
        labState.context = null;
      } else if (labState.mode === "(config)#") {
        labState.mode = "#";
        labState.context = null;
      } else if (labState.mode === "#") {
        labState.mode = ">";
        labState.context = null;
      }
      renderLab();
      return;
    }

    if (/^end$/i.test(cmd)) {
      if (labState.mode.startsWith("(config")) {
        labState.mode = "#";
        labState.context = null;
        labState.logs.push({ type: "info", text: "%SYS-5-CONFIG_I: Configured from console by console" });
      }
      labState.steps.forEach((st) => {
        st.commands.forEach((c) => {
          if (!c.completed && c.regex.test(cmd)) c.completed = true;
        });
      });
      checkLabCompletion();
      renderLab();
      return;
    }

    // Piège Cisco IOS : bloquer ip address sur une sous-interface tant que encapsulation dot1Q n'a pas été configurée
    if (labState.mode === "(config-subif)#" && /^ip\s+add(ress)?\b/i.test(cmd)) {
      const missingDot1q = labState.steps.some((st) =>
        st.commands.some((c) => !c.completed && c.requireContext === labState.context && /dot1q/i.test(c.regex.source))
      );
      if (missingDot1q) {
        labState.logs.push({
          type: "err",
          text: "% Configuring IP routing on a LAN subinterface is only allowed if that subinterface is already configured as part of an IEEE 802.1Q VLAN (tape d'abord 'encapsulation dot1Q <id>')."
        });
        renderLab();
        return;
      }
    }

    // Recherche d'une commande attendue non encore validée
    let matchedCmd = null;
    for (const st of labState.steps) {
      for (const c of st.commands) {
        if (c.completed) continue;
        const allowedModes = Array.isArray(c.mode) ? c.mode : [c.mode];
        const canSwitchFromSubMode = allowedModes.includes("(config)#") && labState.mode.startsWith("(config-") && /^(int|interface|vlan|line|ip\s+default-gateway|spanning-tree)\b/i.test(cmd);
        const modeOk = allowedModes.includes(labState.mode) || canSwitchFromSubMode;
        const contextOk = !c.requireContext || c.requireContext === labState.context;

        if (modeOk && contextOk && c.regex.test(cmd)) {
          matchedCmd = c;
          break;
        }
      }
      if (matchedCmd) break;
    }

    if (matchedCmd) {
      matchedCmd.completed = true;
      if (matchedCmd.setHostname) labState.deviceName = matchedCmd.setHostname;
      if (matchedCmd.nextMode) labState.mode = matchedCmd.nextMode;
      if (matchedCmd.setContext !== undefined) labState.context = matchedCmd.setContext;

      labState.logs.push({
        type: "ok",
        text: matchedCmd.feedback || "✓ Commande validée."
      });
      checkLabCompletion();
      renderLab();
      return;
    }

    const wrongModeMatch = labState.steps.some((st) => st.commands.some((c) => !c.completed && c.regex.test(cmd)));
    if (wrongModeMatch) {
      labState.logs.push({
        type: "err",
        text: `% Invalid input detected : cette commande ne s'exécute pas dans le mode actuel ${labState.mode}.`
      });
    } else {
      labState.logs.push({
        type: "err",
        text: "% Invalid input detected at '^' marker. Vérifie la syntaxe ou clique sur 'Indice'."
      });
    }

    renderLab();
  }

  function checkLabCompletion() {
    const allDone = labState.steps.every((st) => st.commands.every((c) => c.completed));
    if (allDone) {
      if (!progress.completedLabs) progress.completedLabs = [];
      if (!progress.completedLabs.includes(currentModule.id)) {
        progress.completedLabs.push(currentModule.id);
        saveProgress();
        updateTabBadges();
      }
    }
  }

  // ==================== ÉVÉNEMENTS GLOBAUX ====================
  document.getElementById("btn-home").addEventListener("click", renderDashboard);
  document.getElementById("btn-back-dashboard").addEventListener("click", renderDashboard);

  document.getElementById("btn-toggle-complete").addEventListener("click", () => {
    const idx = progress.completedModules.indexOf(currentModule.id);
    if (idx === -1) progress.completedModules.push(currentModule.id);
    else progress.completedModules.splice(idx, 1);
    saveProgress();
    updateCompleteButton();
  });

  document.getElementById("btn-reset-progress").addEventListener("click", () => {
    if (confirm("Réinitialiser toute ta progression (modules, scores, flashcards et TP) ?")) {
      progress = { completedModules: [], completedLabs: [], quizScores: {}, masteredCards: {} };
      saveProgress();
      renderDashboard();
    }
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderModuleCards();
  });

  filterBar.querySelectorAll(".pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      filterBar.querySelectorAll(".pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeBlockFilter = pill.dataset.block;
      renderModuleCards();
    });
  });

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== LANCEMENT ====================
  initTheme();
  renderDashboard();
});
