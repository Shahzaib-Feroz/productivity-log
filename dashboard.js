// ==========================================================================
// Dashboard Page Logic — Stats, Charts, Recent Sessions, Quick Add
// ==========================================================================

import { requireAuth } from "./auth.js";
import { getAllUserSessions, createFocusSession } from "./db.js";
import { initFocusTimer } from "./timer.js";
import {
  CATEGORIES,
  CATEGORY_COLORS,
  formatDuration,
  formatDisplayDate,
  toLocalDateString,
  getWeekBounds,
  calculateDurationMinutes,
  getCategoryBadgeClass,
  escapeHtml,
  showToast,
  getChartColors,
  setButtonLoading
} from "./utils.js";

let dailyChartInstance = null;
let weeklyChartInstance = null;
let cachedSessions = [];

requireAuth(async (user) => {
  initFocusTimer(user, () => loadDashboardData(user.uid));
  initQuickAddModal(user);
  await loadDashboardData(user.uid);

  window.addEventListener("themechange", () => {
    renderCharts(cachedSessions);
  });
});

async function loadDashboardData(uid) {
  try {
    cachedSessions = await getAllUserSessions(uid);
    renderStats(cachedSessions);
    renderRecentSessions(cachedSessions);
    renderCharts(cachedSessions);
  } catch (error) {
    console.error("Dashboard load error:", error);
    showToast("Failed to load productivity data from Firestore.", "error");
  }
}

function renderStats(sessions) {
  const todayStr = toLocalDateString();
  const { weekDates } = getWeekBounds(todayStr);
  const weekSet = new Set(weekDates);

  const todaySessions = sessions.filter((s) => s.date === todayStr);
  const todayMinutes = todaySessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);

  const weekSessions = sessions.filter((s) => weekSet.has(s.date));
  const weekMinutes = weekSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
  const avgDailyMinutes = weekMinutes / 7;

  document.getElementById("stat-today-time").textContent = formatDuration(todayMinutes);
  document.getElementById("stat-today-count").textContent = todaySessions.length;
  document.getElementById("stat-week-time").textContent = formatDuration(weekMinutes);
  document.getElementById("stat-avg-time").textContent = formatDuration(avgDailyMinutes);
}

function renderRecentSessions(sessions) {
  const container = document.getElementById("recent-sessions-body");
  const emptyEl = document.getElementById("recent-sessions-empty");
  const tableWrap = document.getElementById("recent-sessions-table-wrap");

  const recent = sessions.slice(0, 5);
  if (recent.length === 0) {
    tableWrap.classList.add("hidden");
    emptyEl.classList.remove("hidden");
    return;
  }

  tableWrap.classList.remove("hidden");
  emptyEl.classList.add("hidden");

  container.innerHTML = recent
    .map(
      (s) => `
      <tr>
        <td>
          <div class="session-title-cell">${escapeHtml(s.title)}</div>
          ${s.notes ? `<div class="session-notes-cell">${escapeHtml(s.notes)}</div>` : ""}
        </td>
        <td><span class="${getCategoryBadgeClass(s.category)}">${escapeHtml(s.category)}</span></td>
        <td>${escapeHtml(formatDisplayDate(s.date))}</td>
        <td>${escapeHtml(s.startTime)} – ${escapeHtml(s.endTime)}</td>
        <td><strong>${formatDuration(s.durationMinutes)}</strong></td>
      </tr>
    `
    )
    .join("");
}

function renderCharts(sessions) {
  if (typeof Chart === "undefined") return;

  const { textColor, gridColor } = getChartColors();
  const todayStr = toLocalDateString();
  const todaySessions = sessions.filter((s) => s.date === todayStr);

  // 1. Daily Productivity Chart (by Category for Today)
  const dailyCanvas = document.getElementById("daily-chart");
  const dailyEmpty = document.getElementById("daily-chart-empty");

  if (dailyChartInstance) {
    dailyChartInstance.destroy();
    dailyChartInstance = null;
  }

  if (todaySessions.length === 0) {
    dailyCanvas.classList.add("hidden");
    dailyEmpty.classList.remove("hidden");
  } else {
    dailyCanvas.classList.remove("hidden");
    dailyEmpty.classList.add("hidden");

    const categoryTotals = {};
    CATEGORIES.forEach((cat) => (categoryTotals[cat] = 0));
    todaySessions.forEach((s) => {
      const cat = CATEGORIES.includes(s.category) ? s.category : "Other";
      categoryTotals[cat] += Number(s.durationMinutes) || 0;
    });

    const activeCats = CATEGORIES.filter((cat) => categoryTotals[cat] > 0);
    dailyChartInstance = new Chart(dailyCanvas, {
      type: "doughnut",
      data: {
        labels: activeCats,
        datasets: [
          {
            data: activeCats.map((c) => categoryTotals[c]),
            backgroundColor: activeCats.map((c) => CATEGORY_COLORS[c]),
            borderWidth: 0,
            hoverOffset: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "65%",
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: textColor, padding: 14, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${formatDuration(ctx.raw)}`
            }
          }
        }
      }
    });
  }

  // 2. Weekly Productivity Chart (Mon - Sun)
  const weeklyCanvas = document.getElementById("weekly-chart");
  if (weeklyChartInstance) {
    weeklyChartInstance.destroy();
    weeklyChartInstance = null;
  }

  const { weekDates, dayNames } = getWeekBounds(todayStr);
  const dailyMinutes = weekDates.map((d) =>
    sessions
      .filter((s) => s.date === d)
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0)
  );

  weeklyChartInstance = new Chart(weeklyCanvas, {
    type: "bar",
    data: {
      labels: dayNames,
      datasets: [
        {
          label: "Focus Minutes",
          data: dailyMinutes,
          backgroundColor: "#1e3a8a",
          borderRadius: 6,
          maxBarThickness: 38
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` Focus: ${formatDuration(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: textColor }
        },
        y: {
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            callback: (val) => (val >= 60 ? `${(val / 60).toFixed(1)}h` : `${val}m`)
          }
        }
      }
    }
  });
}

/**
 * Quick Add Focus Session Modal on Dashboard
 */
function initQuickAddModal(user) {
  const openBtn = document.getElementById("quick-add-btn");
  const modal = document.getElementById("quick-add-modal");
  const closeBtn = document.getElementById("close-quick-add-btn");
  const cancelBtn = document.getElementById("cancel-quick-add-btn");
  const form = document.getElementById("quick-add-form");

  if (!openBtn || !modal || !form) return;

  const dateInput = document.getElementById("qa-date");
  const startInput = document.getElementById("qa-start");
  const endInput = document.getElementById("qa-end");
  const durationBadge = document.getElementById("qa-duration-preview");

  function updateDurationPreview() {
    const mins = calculateDurationMinutes(startInput.value, endInput.value);
    if (mins === null) {
      durationBadge.textContent = "Invalid time range";
      durationBadge.style.color = "var(--danger)";
      durationBadge.style.background = "var(--danger-soft)";
    } else {
      durationBadge.textContent = `Duration: ${formatDuration(mins)} (${mins} min)`;
      durationBadge.style.color = "var(--primary)";
      durationBadge.style.background = "var(--primary-soft)";
    }
  }

  openBtn.addEventListener("click", () => {
    dateInput.value = toLocalDateString();
    startInput.value = "09:00";
    endInput.value = "10:00";
    updateDurationPreview();
    modal.classList.remove("hidden");
  });

  const closeModal = () => modal.classList.add("hidden");
  closeBtn?.addEventListener("click", closeModal);
  cancelBtn?.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  startInput.addEventListener("input", updateDurationPreview);
  endInput.addEventListener("input", updateDurationPreview);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("qa-title").value.trim();
    const category = document.getElementById("qa-category").value;
    const date = dateInput.value;
    const startTime = startInput.value;
    const endTime = endInput.value;
    const notes = document.getElementById("qa-notes").value.trim();
    const submitBtn = document.getElementById("qa-submit-btn");

    if (!title) {
      showToast("Please enter a session title.", "error");
      return;
    }

    const durationMinutes = calculateDurationMinutes(startTime, endTime);
    if (!durationMinutes) {
      showToast("End time must be later than start time.", "error");
      return;
    }

    try {
      setButtonLoading(submitBtn, true, "Saving...");
      await createFocusSession(user.uid, {
        title,
        category,
        date,
        startTime,
        endTime,
        durationMinutes,
        notes
      });
      form.reset();
      closeModal();
      showToast("Focus session saved!", "success");
      await loadDashboardData(user.uid);
    } catch (error) {
      console.error("Quick add error:", error);
      showToast("Failed to save session. Please try again.", "error");
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}
