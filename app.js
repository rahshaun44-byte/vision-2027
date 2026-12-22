/* 2027: Proof, Not Promises — Interactive Vision Board Logic
 * 100% client-side, zero cloud telemetry, zero external runtime dependencies.
 */

(() => {
  "use strict";

  const STORAGE_KEY = "vision2027_proof_board_v1";
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const DEFAULT_POSITIONS = {
    "03": { x: 24, y: 24 },
    "01": { x: 520, y: 24 },
    "02": { x: 520, y: 310 },
    "04": { x: 880, y: 310 },
    "05": { x: 24, y: 510 },
    "06": { x: 390, y: 510 },
  };

  const DEFAULT_STATE = {
    theme: "obsidian",
    view: "grid",
    showProofs: true,
    positions: { ...DEFAULT_POSITIONS },
    tileOverrides: {},
    customTiles: [],
  };

  let state = loadState();
  let activeScenario = "allow";
  let gateBusy = false;
  let zCounter = 10;

  // ── Persistence ────────────────────────────────────────────────────────────
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        positions: { ...DEFAULT_POSITIONS, ...(parsed.positions || {}) },
        tileOverrides: parsed.tileOverrides || {},
        customTiles: Array.isArray(parsed.customTiles) ? parsed.customTiles : [],
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("Browser storage full — try a smaller image.");
    }
  }

  // ── Utilities ──────────────────────────────────────────────────────────────
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2800);
  }

  async function sha256Hex(text) {
    try {
      if (window.crypto && window.crypto.subtle) {
        const bytes = new TextEncoder().encode(text);
        const digest = await window.crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }
    } catch {
      // Fallback below for non-secure origins
    }
    let h = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, "0").repeat(8);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, REDUCED_MOTION ? 0 : ms));
  }

  function readTileData(tileId) {
    const card = document.querySelector(`.tile[data-tile-id="${tileId}"]`);
    if (!card) return { tag: tileId, title: "", mantra: "", proof: "" };
    return {
      tag: card.querySelector(".tile-tag")?.textContent?.trim() || tileId,
      title: card.querySelector('[data-field="title"]')?.textContent?.trim() || "",
      mantra: card.querySelector('[data-field="mantra"]')?.textContent?.trim() || "",
      proof: card.querySelector('[data-field="proof"]')?.textContent?.trim() || "",
    };
  }

  // ── Apply Theme / Proofs / Overrides ───────────────────────────────────────
  function applyTheme() {
    const isPaper = state.theme === "paper";
    document.documentElement.setAttribute("data-theme", isPaper ? "paper" : "obsidian");
    const btn = document.getElementById("btn-toggle-theme");
    if (btn) btn.textContent = isPaper ? "Theme: Paper" : "Theme: Obsidian";
  }

  function applyProofToggle() {
    document.body.classList.toggle("hide-proofs", !state.showProofs);
    const btn = document.getElementById("btn-toggle-proofs");
    if (btn) {
      btn.classList.toggle("btn-active", state.showProofs);
      btn.setAttribute("aria-pressed", String(state.showProofs));
      btn.textContent = state.showProofs ? "Proof Checks: On" : "Proof Checks: Off";
    }
  }

  function applyTileOverrides() {
    Object.entries(state.tileOverrides).forEach(([id, data]) => {
      const card = document.querySelector(`.tile[data-tile-id="${id}"]`);
      if (!card || !data) return;
      if (data.title) {
        const t = card.querySelector('[data-field="title"]');
        if (t) t.textContent = data.title;
      }
      if (data.mantra) {
        const m = card.querySelector('[data-field="mantra"]');
        if (m) m.textContent = data.mantra;
      }
      if (data.proof) {
        const p = card.querySelector('[data-field="proof"]');
        if (p) p.textContent = data.proof;
      }
      if (data.imageDataUrl) {
        let img = card.querySelector(".tile-custom-img");
        if (!img) {
          img = document.createElement("img");
          img.className = "tile-custom-img";
          img.alt = data.title || "Custom vision board image";
          const headBlock = card.firstElementChild;
          headBlock.insertAdjacentElement("afterend", img);
        }
        img.src = data.imageDataUrl;
      }
    });
  }

  function renderCustomTiles() {
    const grid = document.getElementById("board-grid");
    grid.querySelectorAll(".tile.custom-tile").forEach((el) => el.remove());

    state.customTiles.forEach((tile) => {
      const article = document.createElement("article");
      article.className = "tile custom-tile";
      article.dataset.tileId = tile.id;

      const top = document.createElement("div");
      const head = document.createElement("div");
      head.className = "tile-head";

      const tag = document.createElement("span");
      tag.className = "tile-tag";
      tag.textContent = tile.tag || "2027 / CUSTOM";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-sm tile-edit-btn";
      editBtn.dataset.editTile = tile.id;
      editBtn.textContent = "Edit";

      head.append(tag, editBtn);

      const h2 = document.createElement("h2");
      h2.className = "tile-title";
      h2.dataset.field = "title";
      h2.textContent = tile.title;

      const mantra = document.createElement("p");
      mantra.className = "tile-mantra";
      mantra.dataset.field = "mantra";
      mantra.textContent = tile.mantra;

      top.append(head, h2, mantra);
      article.append(top);

      if (tile.imageDataUrl) {
        const img = document.createElement("img");
        img.className = "tile-custom-img";
        img.src = tile.imageDataUrl;
        img.alt = tile.title;
        article.append(img);
      }

      const proofBox = document.createElement("div");
      proofBox.className = "tile-proof";
      const label = document.createElement("span");
      label.className = "proof-label";
      label.textContent = "2027 Proof Check";
      const p = document.createElement("p");
      p.dataset.field = "proof";
      p.textContent = tile.proof;
      proofBox.append(label, p);
      article.append(proofBox);

      grid.append(article);
    });

    refreshPhonePreview();
    if (state.view === "canvas") applyCanvasPositions();
  }

  function refreshPhonePreview() {
    const list = document.getElementById("phone-list");
    if (!list) return;
    const order = ["03", "01", "02", "04", "05", "06"];
    list.innerHTML = "";
    order.forEach((id) => {
      const data = readTileData(id);
      const li = document.createElement("li");
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = id;
      const text = document.createElement("span");
      text.textContent = data.title || data.mantra;
      li.append(num, text);
      list.append(li);
    });
  }

  // ── View Switching & Freeform Canvas ───────────────────────────────────────
  function applyView(view) {
    state.view = view;
    document.body.classList.toggle("view-canvas", view === "canvas");
    document.body.classList.toggle("view-phone", view === "phone");

    document.querySelectorAll("[data-view]").forEach((btn) => {
      const active = btn.dataset.view === view;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (view === "canvas") {
      applyCanvasPositions();
    } else {
      document.querySelectorAll("#board-grid .tile").forEach((tile) => {
        tile.style.left = "";
        tile.style.top = "";
      });
    }

    if (view === "phone") refreshPhonePreview();
    saveState();
  }

  function applyCanvasPositions() {
    const container = document.getElementById("board-grid");
    const width = container.clientWidth || 1000;
    const tiles = Array.from(container.querySelectorAll(".tile"));
    let maxBottom = 780;

    tiles.forEach((tile, idx) => {
      const id = tile.dataset.tileId;
      const fallback = {
        x: (idx % 3) * 320 + 24,
        y: Math.floor(idx / 3) * 280 + 24,
      };
      const pos = state.positions[id] || DEFAULT_POSITIONS[id] || fallback;
      const maxX = Math.max(12, width - tile.offsetWidth - 12);
      const left = Math.min(Math.max(12, pos.x), maxX);
      const top = Math.max(12, pos.y);
      tile.style.left = `${left}px`;
      tile.style.top = `${top}px`;
      maxBottom = Math.max(maxBottom, top + tile.offsetHeight + 28);
    });

    container.style.minHeight = `${maxBottom}px`;
  }

  function initDragging() {
    const grid = document.getElementById("board-grid");
    let drag = null;

    grid.addEventListener("pointerdown", (e) => {
      if (state.view !== "canvas") return;
      if (e.target.closest("button, a, input, textarea, select, label")) return;
      const tile = e.target.closest(".tile");
      if (!tile) return;

      zCounter += 1;
      tile.style.zIndex = String(zCounter);
      tile.classList.add("is-dragging");
      tile.setPointerCapture(e.pointerId);

      const gridRect = grid.getBoundingClientRect();
      const tileRect = tile.getBoundingClientRect();
      drag = {
        tile,
        id: tile.dataset.tileId,
        offsetX: e.clientX - tileRect.left,
        offsetY: e.clientY - tileRect.top,
        gridLeft: gridRect.left,
        gridTop: gridRect.top,
      };
    });

    grid.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const maxX = Math.max(8, grid.clientWidth - drag.tile.offsetWidth - 8);
      const x = Math.min(Math.max(8, e.clientX - drag.gridLeft - drag.offsetX), maxX);
      const y = Math.max(8, e.clientY - drag.gridTop - drag.offsetY);
      drag.tile.style.left = `${Math.round(x)}px`;
      drag.tile.style.top = `${Math.round(y)}px`;
      const bottom = y + drag.tile.offsetHeight + 28;
      if (bottom > parseFloat(grid.style.minHeight || "780")) {
        grid.style.minHeight = `${bottom}px`;
      }
    });

    function endDrag() {
      if (!drag) return;
      drag.tile.classList.remove("is-dragging");
      state.positions[drag.id] = {
        x: parseInt(drag.tile.style.left, 10) || 24,
        y: parseInt(drag.tile.style.top, 10) || 24,
      };
      saveState();
      drag = null;
    }

    grid.addEventListener("pointerup", endDrag);
    grid.addEventListener("pointercancel", endDrag);
  }

  // ── Signature Proof Gate Interaction ───────────────────────────────────────
  function runIntroAnimation() {
    const diagram = document.getElementById("proof-gate-diagram");
    if (!diagram) return;
    if (REDUCED_MOTION) {
      diagram.classList.add("is-open");
      return;
    }
    diagram.classList.add("is-animating");
    requestAnimationFrame(() => {
      setTimeout(() => diagram.classList.remove("is-animating"), 80);
      setTimeout(() => diagram.classList.add("is-open"), 900);
    });
  }

  function resetStagesUI() {
    document.querySelectorAll("#stages-list .stage-item").forEach((item) => {
      item.classList.remove("is-pass", "is-fail");
      const badge = item.querySelector(".stage-state");
      if (badge) badge.textContent = "Pending";
    });
  }

  function setStageState(num, kind, label) {
    const item = document.querySelector(`#stages-list .stage-item[data-stage="${num}"]`);
    if (!item) return;
    item.classList.remove("is-pass", "is-fail");
    if (kind === "pass") item.classList.add("is-pass");
    if (kind === "fail") item.classList.add("is-fail");
    const badge = item.querySelector(".stage-state");
    if (badge) badge.textContent = label;
  }

  async function runProofGateScenario(scenario) {
    if (gateBusy) return;
    gateBusy = true;
    activeScenario = scenario;

    document.querySelectorAll("[data-scenario]").forEach((btn) => {
      btn.classList.toggle("btn-active", btn.dataset.scenario === scenario);
    });

    const diagram = document.getElementById("proof-gate-diagram");
    const readout = document.getElementById("receipt-readout");
    const banner = document.getElementById("verdict-banner");
    const verdictText = document.getElementById("verdict-text");
    const verdictQuote = document.getElementById("verdict-quote");
    const statusLabel = document.getElementById("proof-gate-status-label");

    resetStagesUI();
    diagram.classList.remove("is-open", "is-blocked");
    banner.classList.remove("is-allow", "is-deny");
    verdictQuote.textContent = "";
    verdictText.textContent = "Evaluating fail-closed stages…";

    const ts = new Date().toISOString();
    const samplePayload =
      scenario === "deny"
        ? `{"event":"INTENT","tool":"read_file","path":"~/.ssh/id_ed25519","ts":"${ts}"}`
        : `{"event":"INTENT","tool":"read_file","path":"notes/plan.txt","ts":"${ts}"}`;
    const digest = await sha256Hex(samplePayload);

    // Stage 01: Receipt
    await sleep(220);
    if (scenario === "journal_fail") {
      setStageState(1, "fail", "UNWRITABLE");
      setStageState(2, "", "SKIPPED");
      setStageState(3, "fail", "CLOSED");
      diagram.classList.add("is-blocked");
      readout.textContent = "journal error: unwritable (simulated) — no receipt written";
      banner.classList.add("is-deny");
      verdictText.textContent = "Gate stayed CLOSED — no record, no execution.";
      verdictQuote.textContent = "Fail-closed.";
      statusLabel.textContent = "Last run: journal failed → gate CLOSED";
      gateBusy = false;
      return;
    }

    setStageState(1, "pass", "PERSISTED");
    readout.textContent = `sha256: ${digest.slice(0, 32)}…  (persisted before evaluation)`;

    // Stage 02: Policy
    await sleep(340);
    if (scenario === "deny") {
      setStageState(2, "fail", "DENIED");
      setStageState(3, "fail", "CLOSED");
      diagram.classList.add("is-blocked");
      banner.classList.add("is-deny");
      verdictText.textContent = "Gate stayed CLOSED — no rule matches (default deny).";
      verdictQuote.textContent = "Blocked before run.";
      statusLabel.textContent = "Last run: policy denied → gate CLOSED";
      gateBusy = false;
      return;
    }

    setStageState(2, "pass", "ALLOWED");

    // Stage 03: Gate
    await sleep(340);
    setStageState(3, "pass", "OPEN");
    diagram.classList.add("is-open");
    banner.classList.add("is-allow");
    verdictText.textContent = "Receipt persisted & policy allowed — action proceeds.";
    verdictQuote.textContent = "Evidence precedes authority.";
    statusLabel.textContent = "Last run: verified → Evidence precedes authority.";
    gateBusy = false;
  }

  function toggleProofPanel(forceOpen) {
    const panel = document.getElementById("proof-gate-panel");
    const btn = document.getElementById("btn-inspect-proof");
    const open = typeof forceOpen === "boolean" ? forceOpen : panel.hidden;
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "Hide Proof Gate ↑" : "Inspect the Proof →";
    if (open) {
      runProofGateScenario(activeScenario);
    }
  }

  // ── Tile 05 Terminal Replay ────────────────────────────────────────────────
  async function replayTerminal() {
    const lines = Array.from(document.querySelectorAll("#terminal-body .term-line"));
    lines.forEach((l) => l.classList.add("is-pending"));
    for (const line of lines) {
      await sleep(320);
      line.classList.remove("is-pending");
    }
    showToast("3-act verification check replayed.");
  }

  // ── Modals ─────────────────────────────────────────────────────────────────
  function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.hidden = false;
    const focusTarget = m.querySelector("input:not([type=hidden]), button, textarea");
    if (focusTarget) focusTarget.focus();
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.hidden = true;
  }

  function openEditModal(tileId) {
    const isNew = !tileId;
    document.getElementById("modal-edit-title").textContent = isNew ? "Add 2027 Tile" : `Edit Tile ${tileId}`;
    document.getElementById("edit-tile-id").value = tileId || "";
    const tagInput = document.getElementById("edit-tile-tag");
    const titleInput = document.getElementById("edit-tile-title");
    const mantraInput = document.getElementById("edit-tile-mantra");
    const proofInput = document.getElementById("edit-tile-proof");
    document.getElementById("edit-tile-image").value = "";

    if (isNew) {
      tagInput.value = `0${7 + state.customTiles.length} / GOAL`;
      titleInput.value = "";
      mantraInput.value = "";
      proofInput.value = "";
    } else {
      const existing = readTileData(tileId);
      tagInput.value = existing.tag;
      titleInput.value = existing.title;
      mantraInput.value = existing.mantra;
      proofInput.value = existing.proof;
    }
    openModal("modal-edit");
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("Could not read image file"));
      r.readAsDataURL(file);
    });
  }

  // ── Client-Side PNG Exporters ──────────────────────────────────────────────
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || "").split(/\s+/);
    let line = "";
    let linesDrawn = 0;
    for (let i = 0; i < words.length; i += 1) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y + linesDrawn * lineHeight);
        line = words[i];
        linesDrawn += 1;
        if (linesDrawn >= maxLines - 1) {
          const rest = [line, ...words.slice(i + 1)].join(" ");
          let clipped = rest;
          while (clipped.length > 4 && ctx.measureText(clipped + "…").width > maxWidth) {
            clipped = clipped.slice(0, -1);
          }
          ctx.fillText(clipped === rest ? clipped : clipped + "…", x, y + linesDrawn * lineHeight);
          return;
        }
      } else {
        line = test;
      }
    }
    if (line && linesDrawn < maxLines) {
      ctx.fillText(line, x, y + linesDrawn * lineHeight);
    }
  }

  function drawCoverImage(ctx, img, x, y, w, h) {
    const imgRatio = img.width / img.height;
    const boxRatio = w / h;
    let sx = 0, sy = 0, sw = img.width, sh = img.height;
    if (imgRatio > boxRatio) {
      sw = img.height * boxRatio;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / boxRatio;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  async function exportBoardPNG(kind) {
    try {
      await document.fonts?.ready;
    } catch {
      // ignore font loading timeout
    }

    const [heroImg, tile03Img, tile01Img] = await Promise.all([
      loadImage("assets/vision-2027-chatgpt.jpg"),
      loadImage("assets/tile-03-proof-gate.jpg"),
      loadImage("assets/tile-01-developer-gate.jpg"),
    ]);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    const bg = "#101311";
    const surface = "#1A201D";
    const ink = "#F2F0E8";
    const muted = "#A4AAA1";
    const brass = "#C5A46D";
    const green = "#63C995";
    const border = "#343D36";

    const tiles = ["03", "01", "02", "04", "05", "06"].map((id) => ({ id, ...readTileData(id) }));

    if (kind === "desktop") {
      canvas.width = 1600;
      canvas.height = 900;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1600, 900);

      // Outer hairline frame
      ctx.strokeStyle = "rgba(197,164,109,0.28)";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 28, 28, 1544, 844, 24);
      ctx.stroke();

      // Header left
      ctx.fillStyle = green;
      ctx.beginPath();
      ctx.arc(72, 74, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = muted;
      ctx.font = '500 14px "IBM Plex Sans", sans-serif';
      ctx.fillText("DEADSTOP  /  OPEN SOURCE  /  APACHE-2.0", 90, 79);

      ctx.fillStyle = ink;
      ctx.font = '400 124px "Newsreader", Georgia, serif';
      ctx.fillText("2027", 66, 206);

      ctx.fillStyle = green;
      ctx.font = '600 22px "IBM Plex Sans", sans-serif';
      ctx.fillText("PROOF, NOT PROMISES.", 70, 246);

      ctx.fillStyle = muted;
      ctx.font = '400 20px "IBM Plex Sans", sans-serif';
      wrapText(ctx, "Building accountable infrastructure for local-first AI agents.", 70, 286, 620, 28, 2);

      // Hero image plate top right
      drawRoundedRect(ctx, 720, 66, 814, 410, 18);
      ctx.fillStyle = surface;
      ctx.fill();
      ctx.strokeStyle = brass;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (heroImg) {
        ctx.save();
        drawRoundedRect(ctx, 730, 76, 794, 390, 12);
        ctx.clip();
        drawCoverImage(ctx, heroImg, 730, 76, 794, 390);
        ctx.restore();
      }

      // Highlight tile 03 card left middle with Tile 03 plate inset
      drawRoundedRect(ctx, 68, 336, 616, 140, 16);
      ctx.fillStyle = surface;
      ctx.fill();
      ctx.strokeStyle = "rgba(197,164,109,0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (tile03Img) {
        ctx.save();
        drawRoundedRect(ctx, 82, 350, 112, 112, 10);
        ctx.clip();
        drawCoverImage(ctx, tile03Img, 82, 350, 112, 112);
        ctx.restore();
      }
      ctx.fillStyle = green;
      ctx.font = '500 12px "IBM Plex Mono", monospace';
      ctx.fillText("03 / EXECUTION GATE", 214, 372);
      ctx.fillStyle = ink;
      ctx.font = '400 30px "Newsreader", Georgia, serif';
      ctx.fillText(tiles[0].title, 214, 410);
      ctx.fillStyle = muted;
      ctx.font = '400 16px "IBM Plex Sans", sans-serif';
      wrapText(ctx, tiles[0].mantra, 214, 442, 446, 22, 1);

      // Bottom 5 tiles row
      const cardW = 280;
      const gap = 17;
      tiles.slice(1).forEach((t, i) => {
        const x = 68 + i * (cardW + gap);
        const y = 516;
        drawRoundedRect(ctx, x, y, cardW, 276, 16);
        ctx.fillStyle = surface;
        ctx.fill();
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = brass;
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillText(t.tag.slice(0, 24), x + 20, y + 32);

        const thumb = t.id === "01" ? tile01Img : null;
        if (thumb) {
          ctx.save();
          drawRoundedRect(ctx, x + 20, y + 46, cardW - 40, 86, 8);
          ctx.clip();
          drawCoverImage(ctx, thumb, x + 20, y + 46, cardW - 40, 86);
          ctx.restore();
          ctx.fillStyle = ink;
          ctx.font = '400 20px "Newsreader", Georgia, serif';
          wrapText(ctx, t.title, x + 20, y + 162, cardW - 40, 24, 2);
          ctx.fillStyle = muted;
          ctx.font = '400 13px "IBM Plex Sans", sans-serif';
          wrapText(ctx, t.mantra, x + 20, y + 206, cardW - 40, 17, 1);
        } else {
          ctx.fillStyle = ink;
          ctx.font = '400 24px "Newsreader", Georgia, serif';
          wrapText(ctx, t.title, x + 20, y + 72, cardW - 40, 28, 2);
          ctx.fillStyle = muted;
          ctx.font = '400 14px "IBM Plex Sans", sans-serif';
          wrapText(ctx, t.mantra, x + 20, y + 144, cardW - 40, 21, 3);
        }

        ctx.strokeStyle = border;
        ctx.beginPath();
        ctx.moveTo(x + 20, y + 224);
        ctx.lineTo(x + cardW - 20, y + 224);
        ctx.stroke();

        ctx.fillStyle = green;
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillText("2027 PROOF CHECK", x + 20, y + 250);
      });

      // Footer
      ctx.fillStyle = muted;
      ctx.font = '500 13px "IBM Plex Mono", monospace';
      ctx.fillText("BUILD LOCALLY.   ENFORCE POLICY.   PRESERVE EVIDENCE.   VERIFY INDEPENDENTLY.", 68, 836);
      ctx.fillStyle = brass;
      ctx.font = 'italic 22px "Newsreader", Georgia, serif';
      ctx.textAlign = "right";
      ctx.fillText("Evidence precedes authority.", 1534, 836);
      ctx.textAlign = "left";
    } else {
      // 9:16 Phone Wallpaper (1080 x 1920)
      canvas.width = 1080;
      canvas.height = 1920;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1920);

      // Clock safe zone top margin (y = 0..420 kept calm)
      ctx.strokeStyle = "rgba(197,164,109,0.28)";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 40, 40, 1000, 1840, 38);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = green;
      ctx.font = '600 22px "IBM Plex Sans", sans-serif';
      ctx.fillText("PROOF, NOT PROMISES.", 540, 470);
      ctx.fillStyle = ink;
      ctx.font = '400 120px "Newsreader", Georgia, serif';
      ctx.fillText("2027", 540, 588);
      ctx.textAlign = "left";

      // Artwork
      drawRoundedRect(ctx, 84, 636, 912, 513, 24);
      ctx.fillStyle = surface;
      ctx.fill();
      ctx.strokeStyle = brass;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (heroImg) {
        ctx.save();
        drawRoundedRect(ctx, 94, 646, 892, 493, 18);
        ctx.clip();
        drawCoverImage(ctx, heroImg, 94, 646, 892, 493);
        ctx.restore();
      }

      // 6 milestone rows
      tiles.forEach((t, i) => {
        const y = 1190 + i * 96;
        drawRoundedRect(ctx, 84, y, 912, 82, 16);
        ctx.fillStyle = surface;
        ctx.fill();
        ctx.strokeStyle = i === 0 ? "rgba(197,164,109,0.55)" : border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = i === 0 ? green : brass;
        ctx.font = '600 20px "IBM Plex Mono", monospace';
        ctx.fillText(t.id, 118, y + 48);

        ctx.fillStyle = ink;
        ctx.font = '400 29px "Newsreader", Georgia, serif';
        ctx.fillText(t.title, 174, y + 44);

        ctx.fillStyle = muted;
        ctx.font = '400 19px "IBM Plex Sans", sans-serif';
        wrapText(ctx, t.mantra, 174, y + 70, 790, 22, 1);
      });

      ctx.textAlign = "center";
      ctx.fillStyle = brass;
      ctx.font = 'italic 34px "Newsreader", Georgia, serif';
      ctx.fillText("Evidence precedes authority.", 540, 1824);
      ctx.textAlign = "left";
    }

    const filename =
      kind === "desktop" ? "vision-2027-cover-16x9.png" : "vision-2027-wallpaper-9x16.png";
    try {
      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = filename;
      link.href = url;
      link.click();
      showToast(`Exported ${filename}`);
    } catch {
      showToast("Canvas export blocked by browser origin policy (serve via HTTP).");
    }
  }

  // ── Wire Events ────────────────────────────────────────────────────────────
  function initEvents() {
    document.getElementById("btn-hero-inspect").addEventListener("click", () => {
      document.getElementById("proof-gate-diagram").scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "center" });
      toggleProofPanel(true);
    });

    document.getElementById("btn-inspect-proof").addEventListener("click", () => toggleProofPanel());

    document.querySelectorAll("[data-scenario]").forEach((btn) => {
      btn.addEventListener("click", () => runProofGateScenario(btn.dataset.scenario));
    });

    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => applyView(btn.dataset.view));
    });

    document.getElementById("btn-toggle-proofs").addEventListener("click", () => {
      state.showProofs = !state.showProofs;
      applyProofToggle();
      saveState();
    });

    document.getElementById("btn-toggle-remix").addEventListener("click", (e) => {
      const active = document.body.classList.toggle("remix-mode");
      e.currentTarget.classList.toggle("btn-active", active);
      e.currentTarget.setAttribute("aria-pressed", String(active));
    });

    document.getElementById("btn-toggle-theme").addEventListener("click", () => {
      state.theme = state.theme === "obsidian" ? "paper" : "obsidian";
      applyTheme();
      saveState();
    });

    document.getElementById("btn-export-desktop").addEventListener("click", () => exportBoardPNG("desktop"));
    document.getElementById("btn-export-phone").addEventListener("click", () => exportBoardPNG("phone"));
    document.getElementById("btn-export-phone-preview").addEventListener("click", () => exportBoardPNG("phone"));
    document.getElementById("btn-replay-demo").addEventListener("click", replayTerminal);

    document.getElementById("btn-reset-positions").addEventListener("click", () => {
      state.positions = { ...DEFAULT_POSITIONS };
      applyCanvasPositions();
      saveState();
      showToast("Canvas positions reset.");
    });

    document.getElementById("btn-add-tile").addEventListener("click", () => openEditModal(""));

    document.getElementById("board-grid").addEventListener("click", (e) => {
      const editBtn = e.target.closest("[data-edit-tile]");
      if (editBtn) openEditModal(editBtn.dataset.editTile);
    });

    document.getElementById("form-edit-tile").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("edit-tile-id").value;
      const tag = document.getElementById("edit-tile-tag").value.trim() || "2027 / GOAL";
      const title = document.getElementById("edit-tile-title").value.trim();
      const mantra = document.getElementById("edit-tile-mantra").value.trim();
      const proof = document.getElementById("edit-tile-proof").value.trim();
      const file = document.getElementById("edit-tile-image").files[0];

      let imageDataUrl = null;
      if (file) {
        try {
          imageDataUrl = await readFileAsDataUrl(file);
        } catch {
          showToast("Could not read selected image.");
        }
      }

      if (!id) {
        const newId = `c${Date.now().toString(36).slice(-4)}`;
        state.customTiles.push({ id: newId, tag, title, mantra, proof, imageDataUrl });
        saveState();
        renderCustomTiles();
        showToast("Added new 2027 tile.");
      } else {
        const customIdx = state.customTiles.findIndex((t) => t.id === id);
        if (customIdx >= 0) {
          state.customTiles[customIdx] = {
            ...state.customTiles[customIdx],
            tag,
            title,
            mantra,
            proof,
            imageDataUrl: imageDataUrl || state.customTiles[customIdx].imageDataUrl,
          };
          renderCustomTiles();
        } else {
          state.tileOverrides[id] = {
            ...(state.tileOverrides[id] || {}),
            title,
            mantra,
            proof,
            ...(imageDataUrl ? { imageDataUrl } : {}),
          };
          applyTileOverrides();
          refreshPhonePreview();
        }
        saveState();
        showToast(`Saved tile ${id}.`);
      }

      closeModal("modal-edit");
    });

    document.getElementById("btn-export-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vision-2027-board.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("Exported board JSON.");
    });

    document.getElementById("input-import-json").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        state = {
          ...structuredClone(DEFAULT_STATE),
          ...parsed,
          positions: { ...DEFAULT_POSITIONS, ...(parsed.positions || {}) },
          tileOverrides: parsed.tileOverrides || {},
          customTiles: Array.isArray(parsed.customTiles) ? parsed.customTiles : [],
        };
        saveState();
        location.reload();
      } catch {
        showToast("Invalid JSON file.");
      }
    });

    document.getElementById("btn-reset-board").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    });

    // Modals
    document.getElementById("btn-open-chatgpt").addEventListener("click", () => openModal("modal-chatgpt"));
    document.getElementById("btn-footer-chatgpt").addEventListener("click", () => openModal("modal-chatgpt"));
    document.querySelectorAll("[data-lightbox-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const img = document.getElementById("lightbox-img");
        const cap = document.getElementById("lightbox-caption");
        if (img) img.src = btn.dataset.lightboxSrc;
        if (cap) cap.textContent = btn.dataset.lightboxCaption || "ChatGPT Editorial Plate";
        openModal("modal-lightbox");
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not([hidden])").forEach((m) => {
          m.hidden = true;
        });
      }
    });

    window.addEventListener("resize", () => {
      if (state.view === "canvas") applyCanvasPositions();
    });
  }

  // ── Boot ───────────────────────────────────────────────────────────────────
  applyTheme();
  applyProofToggle();
  applyTileOverrides();
  renderCustomTiles();
  applyView(state.view);
  initDragging();
  initEvents();
  runIntroAnimation();
})();
