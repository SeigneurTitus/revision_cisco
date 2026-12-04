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

  // Références DOM
  const dashboardView = document.getElementById("dashboard-view");
  const moduleView = document.getElementById("module-view");
  const modulesGrid = document.getElementById("modules-grid");
  const searchInput = document.getElementById("search-input");
  const filterBar = document.getElementById("filter-bar");

  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");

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
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn("Erreur lecture localStorage", e);
    }
    return { completedModules: [], quizScores: {}, masteredCards: {} };
  }

  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }

  // ==================== TABLEAU DE BORD ====================
  function renderDashboard() {
    dashboardView.classList.remove("hidden");
    moduleView.classList.add("hidden");
    currentModule = null;

    // Calcul des stats globales
    const totalModules = SRWE_MODULES.length;
    const completedCount = progress.completedModules.length;
    const percent = Math.round((completedCount / totalModules) * 100);

    document.getElementById("global-progress-text").textContent = `${percent}%`;
    document.getElementById("global-progress-fill").style.width = `${percent}%`;
    document.getElementById("stat-modules").textContent = `${completedCount} / ${totalModules}`;

    // Moyenne Quiz
    const scoreValues = Object.values(progress.quizScores);
    const avgEl = document.getElementById("stat-quiz-avg");
    if (scoreValues.length > 0) {
      const avg = Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length);
      avgEl.textContent = `${avg}%`;
    } else {
      avgEl.textContent = "—";
    }

    // Flashcards maîtrisées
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

      let statusHtml = `<span class="status-pill status-todo">À réviser</span>`;
      if (mod.comingSoon) statusHtml = `<span class="status-pill status-soon">À ajouter</span>`;
      else if (isDone) statusHtml = `<span class="status-pill status-done">✓ Validé</span>`;

      const metaLeft = mod.comingSoon
        ? `Prêt pour data.js`
        : `🗂️ ${mod.flashcards.length} cartes • 🎯 ${mod.quiz.length} QCM`;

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

    // Écouteurs d'ouverture de module
    document.querySelectorAll(".module-card:not(.locked)").forEach((card) => {
      card.addEventListener("click", () => openModule(Number(card.dataset.id)));
    });
  }

  // ==================== ESPACE MODULE ====================
  function openModule(id) {
    currentModule = SRWE_MODULES.find((m) => m.id === id);
    if (!currentModule || currentModule.comingSoon) return;

    dashboardView.classList.add("hidden");
    moduleView.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });

    document.getElementById("module-badge").textContent = `Module ${currentModule.id} • ${currentModule.blockName}`;
    document.getElementById("module-title").textContent = currentModule.title;
    document.getElementById("module-subtitle").textContent = currentModule.subtitle;

    updateCompleteButton();
    updateTabBadges();
    renderSummary();
    initFlashcards();
    initQuiz();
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
  }

  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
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

    // Boutons Copier CLI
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

    // Sauvegarde du meilleur score & validation auto si >= 80%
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
    if (confirm("Réinitialiser toute ta progression (modules, scores et flashcards) ?")) {
      progress = { completedModules: [], quizScores: {}, masteredCards: {} };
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
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== LANCEMENT ====================
  initTheme();
  renderDashboard();
});