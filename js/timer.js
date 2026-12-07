// ==========================================================================
// Persistent Timestamp-Based Focus Timer (survives tab switches & reloads)
// ==========================================================================

import { createFocusSession } from "./db.js";
import {
  formatHMS,
  showToast,
  toLocalDateString,
  toLocalTimeString,
  setButtonLoading
} from "./utils.js";

function getStorageKey(uid) {
  return `focuslog_timer_${uid}`;
}

function loadTimerState(uid) {
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn("Failed to parse timer state:", e);
  }
  return {
    status: "idle", // "idle" | "running" | "paused"
    title: "",
    category: "Study",
    accumulatedMs: 0,
    lastResumedAt: null,
    sessionStartedAt: null
  };
}

function saveTimerState(uid, state) {
  localStorage.setItem(getStorageKey(uid), JSON.stringify(state));
}

function getElapsedMs(state) {
  if (state.status === "running" && state.lastResumedAt) {
    return state.accumulatedMs + Math.max(0, Date.now() - state.lastResumedAt);
  }
  return state.accumulatedMs || 0;
}

/**
 * Initialize the Focus Timer UI on the Dashboard.
 */
export function initFocusTimer(user, onSessionSaved) {
  const displayEl = document.getElementById("timer-display");
  const statusPill = document.getElementById("timer-status-pill");
  const statusText = document.getElementById("timer-status-text");
  const titleInput = document.getElementById("timer-title");
  const categorySelect = document.getElementById("timer-category");

  const startBtn = document.getElementById("timer-start-btn");
  const pauseBtn = document.getElementById("timer-pause-btn");
  const resumeBtn = document.getElementById("timer-resume-btn");
  const stopBtn = document.getElementById("timer-stop-btn");
  const resetBtn = document.getElementById("timer-reset-btn");

  if (!displayEl || !startBtn) return;

  let state = loadTimerState(user.uid);
  let intervalId = null;

  // Restore saved title & category
  if (state.title) titleInput.value = state.title;
  if (state.category) categorySelect.value = state.category;

  // Persist title/category changes even while running
  titleInput.addEventListener("input", () => {
    state.title = titleInput.value;
    saveTimerState(user.uid, state);
  });

  categorySelect.addEventListener("change", () => {
    state.category = categorySelect.value;
    saveTimerState(user.uid, state);
  });

  function render() {
    const elapsedSec = Math.floor(getElapsedMs(state) / 1000);
    displayEl.textContent = formatHMS(elapsedSec);

    statusPill.className = "timer-status-pill";
    if (state.status === "running") {
      statusPill.classList.add("running");
      statusText.textContent = "Focusing";
    } else if (state.status === "paused") {
      statusPill.classList.add("paused");
      statusText.textContent = "Paused";
    } else {
      statusText.textContent = "Ready";
    }

    startBtn.classList.toggle("hidden", state.status !== "idle");
    pauseBtn.classList.toggle("hidden", state.status !== "running");
    resumeBtn.classList.toggle("hidden", state.status !== "paused");
    stopBtn.classList.toggle("hidden", state.status === "idle");
    resetBtn.classList.toggle("hidden", state.status === "idle");
  }

  function startTicking() {
    stopTicking();
    intervalId = setInterval(render, 500);
  }

  function stopTicking() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  // Re-sync immediately when tab becomes visible again
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) render();
  });

  startBtn.addEventListener("click", () => {
    const title = titleInput.value.trim();
    if (!title) {
      showToast("Please enter a session title before starting.", "error");
      titleInput.focus();
      return;
    }

    const now = Date.now();
    state = {
      status: "running",
      title,
      category: categorySelect.value,
      accumulatedMs: 0,
      lastResumedAt: now,
      sessionStartedAt: now
    };
    saveTimerState(user.uid, state);
    render();
    startTicking();
    showToast("Focus timer started!", "info");
  });

  pauseBtn.addEventListener("click", () => {
    if (state.status !== "running") return;
    state.accumulatedMs = getElapsedMs(state);
    state.lastResumedAt = null;
    state.status = "paused";
    saveTimerState(user.uid, state);
    stopTicking();
    render();
  });

  resumeBtn.addEventListener("click", () => {
    if (state.status !== "paused") return;
    state.lastResumedAt = Date.now();
    state.status = "running";
    saveTimerState(user.uid, state);
    render();
    startTicking();
  });

  resetBtn.addEventListener("click", () => {
    stopTicking();
    state = {
      status: "idle",
      title: titleInput.value.trim(),
      category: categorySelect.value,
      accumulatedMs: 0,
      lastResumedAt: null,
      sessionStartedAt: null
    };
    saveTimerState(user.uid, state);
    render();
    showToast("Timer reset.", "info");
  });

  stopBtn.addEventListener("click", async () => {
    const elapsedMs = getElapsedMs(state);
    const elapsedSeconds = Math.floor(elapsedMs / 1000);

    if (elapsedSeconds < 10) {
      showToast("Focus for at least 10 seconds before saving a session.", "error");
      return;
    }

    const title = titleInput.value.trim() || state.title || "Focus Session";
    const category = categorySelect.value || state.category || "Study";
    const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

    const startDt = new Date(state.sessionStartedAt || Date.now() - elapsedMs);
    const endDt = new Date(startDt.getTime() + durationMinutes * 60000);

    const sessionPayload = {
      title,
      category,
      date: toLocalDateString(startDt),
      startTime: toLocalTimeString(startDt),
      endTime: toLocalTimeString(endDt),
      durationMinutes,
      notes: "Recorded via Focus Timer"
    };

    try {
      setButtonLoading(stopBtn, true, "Saving...");
      await createFocusSession(user.uid, sessionPayload);
      stopTicking();

      // Clear timer state
      titleInput.value = "";
      state = {
        status: "idle",
        title: "",
        category,
        accumulatedMs: 0,
        lastResumedAt: null,
        sessionStartedAt: null
      };
      saveTimerState(user.uid, state);
      render();

      showToast(`Saved "${title}" (${durationMinutes} min) to Firestore!`, "success");
      if (typeof onSessionSaved === "function") {
        await onSessionSaved();
      }
    } catch (error) {
      console.error("Failed to save timer session:", error);
      showToast("Error saving session. Check your connection or Firestore rules.", "error");
    } finally {
      setButtonLoading(stopBtn, false);
    }
  });

  // Initial render and resume ticking if already running
  render();
  if (state.status === "running") {
    startTicking();
  }
}
