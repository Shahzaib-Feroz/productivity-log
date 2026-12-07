// ==========================================================================
// Daily & Weekly Productivity Reports (Dynamic Firestore Calculations)
// ==========================================================================

import { requireAuth } from "./auth.js";
import { getAllUserSessions } from "./db.js";
import {
  CATEGORIES,
  CATEGORY_COLORS,
  formatDuration,
  formatDisplayDate,
  toLocalDateString,
  getWeekBounds,
  getCategoryBadgeClass,
  escapeHtml,
  showToast,
  getChartColors
} from "./utils.js";

let allSessions = [];
let primaryChart = null;
let secondaryChart = null;

/**
 * Helper to shift a YYYY-MM-DD string by N days.
 */
function addDays(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateString(dt);
}

/**
 * Compute category-wise totals in minutes for a list of sessions.
 */
function computeCategoryTotals(sessions) {
  const totals = {};
  CATEGORIES.forEach((cat) => (totals[cat] = 0));
  sessions.forEach((s) => {
    const cat = CATEGORIES.includes(s.category) ? s.category : "Other";
    totals[cat] += Number(s.durationMinutes) || 0;
  });
  return totals;
}

// ==========================================================================
// Daily Productivity Report
// ==========================================================================
export function initDailyReportPage() {
  requireAuth(async (user) => {
    const dateInput = document.getElementById("daily-date-picker");
    const prevBtn = document.getElementById("daily-prev-btn");
    const nextBtn = document.getElementById("daily-next-btn");
    const todayBtn = document.getElementById("daily-today-btn");

    dateInput.value = toLocalDateString();

    try {
      allSessions = await getAllUserSessions(user.uid);
      renderDailyReport(dateInput.value);
    } catch (error) {
      console.error("Daily report error:", error);
      showToast("Failed to load daily report data.", "error");
    }

    const updateDate = (newDate) => {
      dateInput.value = newDate;
      renderDailyReport(newDate);
    };

    dateInput.addEventListener("change", () => renderDailyReport(dateInput.value));
    prevBtn.addEventListener("click", () => updateDate(addDays(dateInput.value, -1)));
    nextBtn.addEventListener("click", () => updateDate(addDays(dateInput.value, 1)));
    todayBtn.addEventListener("click", () => updateDate(toLocalDateString()));

    window.addEventListener("themechange", () => renderDailyReport(dateInput.value));
  });
}

function renderDailyReport(selectedDate) {
  const daySessions = allSessions.filter((s) => s.date === selectedDate);
  const totalMinutes = daySessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);

  const catTotals = computeCategoryTotals(daySessions);
  const activeCats = CATEGORIES.filter((c) => catTotals[c] > 0);
  const topCategory =
    activeCats.length > 0
      ? activeCats.reduce((best, c) => (catTotals[c] > catTotals[best] ? c : best), activeCats[0])
      : "—";

  document.getElementById("daily-selected-label").textContent = formatDisplayDate(selectedDate);
  document.getElementById("daily-total-time").textContent = formatDuration(totalMinutes);
  document.getElementById("daily-session-count").textContent = daySessions.length;
  document.getElementById("daily-top-category").textContent = topCategory;

  // Render Daily Chart
  const canvas = document.getElementById("daily-report-chart");
  const chartEmpty = document.getElementById("daily-chart-empty");

  if (primaryChart) {
    primaryChart.destroy();
    primaryChart = null;
  }

  if (daySessions.length === 0) {
    canvas.classList.add("hidden");
    chartEmpty.classList.remove("hidden");
  } else {
    canvas.classList.remove("hidden");
    chartEmpty.classList.add("hidden");

    const { textColor, gridColor } = getChartColors();
    primaryChart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: activeCats,
        datasets: [
          {
            label: "Focus Minutes",
            data: activeCats.map((c) => catTotals[c]),
            backgroundColor: activeCats.map((c) => CATEGORY_COLORS[c]),
            borderRadius: 6,
            maxBarThickness: 44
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
              label: (ctx) => ` ${ctx.label}: ${formatDuration(ctx.raw)}`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor } },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              callback: (v) => (v >= 60 ? `${(v / 60).toFixed(1)}h` : `${v}m`)
            }
          }
        }
      }
    });
  }

  // Render Daily Session List
  const tbody = document.getElementById("daily-sessions-body");
  const tableWrap = document.getElementById("daily-table-wrap");
  const listEmpty = document.getElementById("daily-list-empty");

  if (daySessions.length === 0) {
    tableWrap.classList.add("hidden");
    listEmpty.classList.remove("hidden");
  } else {
    tableWrap.classList.remove("hidden");
    listEmpty.classList.add("hidden");
    tbody.innerHTML = daySessions
      .map(
        (s) => `
        <tr>
          <td>
            <div class="session-title-cell">${escapeHtml(s.title)}</div>
            ${s.notes ? `<div class="session-notes-cell">${escapeHtml(s.notes)}</div>` : ""}
          </td>
          <td><span class="${getCategoryBadgeClass(s.category)}">${escapeHtml(s.category)}</span></td>
          <td>${escapeHtml(s.startTime)} – ${escapeHtml(s.endTime)}</td>
          <td><strong>${formatDuration(s.durationMinutes)}</strong></td>
        </tr>
      `
      )
      .join("");
  }
}

// ==========================================================================
// Weekly Productivity Report
// ==========================================================================
export function initWeeklyReportPage() {
  requireAuth(async (user) => {
    let anchorDate = toLocalDateString();
    const prevBtn = document.getElementById("weekly-prev-btn");
    const nextBtn = document.getElementById("weekly-next-btn");
    const currentBtn = document.getElementById("weekly-current-btn");

    try {
      allSessions = await getAllUserSessions(user.uid);
      renderWeeklyReport(anchorDate);
    } catch (error) {
      console.error("Weekly report error:", error);
      showToast("Failed to load weekly report data.", "error");
    }

    prevBtn.addEventListener("click", () => {
      anchorDate = addDays(anchorDate, -7);
      renderWeeklyReport(anchorDate);
    });

    nextBtn.addEventListener("click", () => {
      anchorDate = addDays(anchorDate, 7);
      renderWeeklyReport(anchorDate);
    });

    currentBtn.addEventListener("click", () => {
      anchorDate = toLocalDateString();
      renderWeeklyReport(anchorDate);
    });

    window.addEventListener("themechange", () => renderWeeklyReport(anchorDate));
  });
}

function renderWeeklyReport(anchorDate) {
  const { mondayStr, sundayStr, weekDates, dayNames, fullDayNames } = getWeekBounds(anchorDate);
  const weekSet = new Set(weekDates);

  const weekSessions = allSessions.filter((s) => weekSet.has(s.date));
  const totalMinutes = weekSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
  const avgPerDayMinutes = totalMinutes / 7;

  // Daily breakdown Mon..Sun
  const dailyStats = weekDates.map((dateStr, idx) => {
    const daySessions = weekSessions.filter((s) => s.date === dateStr);
    const mins = daySessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    return {
      dateStr,
      shortName: dayNames[idx],
      fullName: fullDayNames[idx],
      count: daySessions.length,
      minutes: mins
    };
  });

  // Most productive day
  const bestDay = dailyStats.reduce(
    (best, d) => (d.minutes > best.minutes ? d : best),
    { fullName: "—", minutes: 0 }
  );

  document.getElementById("weekly-range-label").textContent =
    `${formatDisplayDate(mondayStr)} – ${formatDisplayDate(sundayStr)}`;
  document.getElementById("weekly-total-time").textContent = formatDuration(totalMinutes);
  document.getElementById("weekly-total-sessions").textContent = weekSessions.length;
  document.getElementById("weekly-avg-time").textContent = formatDuration(avgPerDayMinutes);
  document.getElementById("weekly-best-day").textContent =
    bestDay.minutes > 0 ? `${bestDay.fullName} (${formatDuration(bestDay.minutes)})` : "No sessions";

  // Weekly Bar Chart (Mon - Sun)
  const { textColor, gridColor } = getChartColors();
  const barCanvas = document.getElementById("weekly-bar-chart");
  if (primaryChart) {
    primaryChart.destroy();
    primaryChart = null;
  }

  primaryChart = new Chart(barCanvas, {
    type: "bar",
    data: {
      labels: dailyStats.map((d) => d.shortName),
      datasets: [
        {
          label: "Focus Minutes",
          data: dailyStats.map((d) => d.minutes),
          backgroundColor: dailyStats.map((d) =>
            d.minutes > 0 && d.minutes === bestDay.minutes ? "#0284c7" : "#1e3a8a"
          ),
          borderRadius: 6,
          maxBarThickness: 42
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
        x: { grid: { display: false }, ticks: { color: textColor } },
        y: {
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            callback: (v) => (v >= 60 ? `${(v / 60).toFixed(1)}h` : `${v}m`)
          }
        }
      }
    }
  });

  // Category-wise Doughnut Chart
  const catCanvas = document.getElementById("weekly-category-chart");
  const catEmpty = document.getElementById("weekly-cat-empty");
  if (secondaryChart) {
    secondaryChart.destroy();
    secondaryChart = null;
  }

  const catTotals = computeCategoryTotals(weekSessions);
  const activeCats = CATEGORIES.filter((c) => catTotals[c] > 0);

  if (activeCats.length === 0) {
    catCanvas.classList.add("hidden");
    catEmpty.classList.remove("hidden");
  } else {
    catCanvas.classList.remove("hidden");
    catEmpty.classList.add("hidden");

    secondaryChart = new Chart(catCanvas, {
      type: "doughnut",
      data: {
        labels: activeCats,
        datasets: [
          {
            data: activeCats.map((c) => catTotals[c]),
            backgroundColor: activeCats.map((c) => CATEGORY_COLORS[c]),
            borderWidth: 0,
            hoverOffset: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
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

  // Daily Breakdown Table (Monday to Sunday)
  const breakdownBody = document.getElementById("weekly-breakdown-body");
  breakdownBody.innerHTML = dailyStats
    .map((d) => {
      const pct = totalMinutes > 0 ? Math.round((d.minutes / totalMinutes) * 100) : 0;
      const isBest = bestDay.minutes > 0 && d.minutes === bestDay.minutes;
      return `
        <tr>
          <td>
            <strong>${d.fullName}</strong>
            ${isBest ? `<span class="badge badge-programming" style="margin-left: 8px;">Most Productive</span>` : ""}
          </td>
          <td>${escapeHtml(formatDisplayDate(d.dateStr))}</td>
          <td>${d.count}</td>
          <td><strong>${formatDuration(d.minutes)}</strong></td>
          <td>${pct}%</td>
        </tr>
      `;
    })
    .join("");
}
