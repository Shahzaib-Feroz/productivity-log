// ==========================================================================
// Shared Utility Functions
// ==========================================================================

export const CATEGORIES = [
  "Study",
  "Programming",
  "Reading",
  "Assignment",
  "Work",
  "Other"
];

export const CATEGORY_COLORS = {
  Study: "#1e3a8a",
  Programming: "#2563eb",
  Reading: "#0284c7",
  Assignment: "#0d9488",
  Work: "#4f46e5",
  Other: "#64748b"
};

/**
 * Safely escape HTML to prevent XSS when inserting user-provided text.
 */
export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Show a toast notification at the bottom-right corner.
 */
export function showToast(message, type = "info", duration = 3500) {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(20px)";
    toast.style.transition = "all 0.2s ease";
    setTimeout(() => toast.remove(), 220);
  }, duration);
}

/**
 * Format total minutes into readable hours and minutes (e.g. "2h 15m" or "45m").
 */
export function formatDuration(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem}m`;
  if (rem === 0) return `${hours}h`;
  return `${hours}h ${rem}m`;
}

/**
 * Format seconds into HH:MM:SS for the Focus Timer.
 */
export function formatHMS(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

/**
 * Return local YYYY-MM-DD date string for today or a Date object.
 */
export function toLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Return local HH:MM time string from a Date object.
 */
export function toLocalTimeString(date = new Date()) {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

/**
 * Format YYYY-MM-DD into a human-friendly date like "Mon, Dec 7, 2026".
 */
export function formatDisplayDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

/**
 * Given a YYYY-MM-DD string, compute the Monday-to-Sunday week bounds.
 */
export function getWeekBounds(dateStr = toLocalDateString()) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const current = new Date(y, m - 1, d);
  const dayOfWeek = current.getDay(); // 0 (Sun) .. 6 (Sat)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(current);
  monday.setDate(current.getDate() + diffToMonday);

  const weekDates = [];
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const fullDayNames = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
  ];

  for (let i = 0; i < 7; i++) {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    weekDates.push(toLocalDateString(dt));
  }

  return {
    mondayStr: weekDates[0],
    sundayStr: weekDates[6],
    weekDates,
    dayNames,
    fullDayNames
  };
}

/**
 * Calculate duration in minutes between HH:MM startTime and HH:MM endTime.
 * Returns null if endTime <= startTime or inputs are invalid.
 */
export function calculateDurationMinutes(startTime, endTime) {
  if (!startTime || !endTime) return null;
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return null;

  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const diff = endTotal - startTotal;
  return diff > 0 ? diff : null;
}

/**
 * Return CSS badge class for a category.
 */
export function getCategoryBadgeClass(category) {
  const key = String(category || "Other").toLowerCase();
  const valid = ["study", "programming", "reading", "assignment", "work", "other"];
  return `badge badge-${valid.includes(key) ? key : "other"}`;
}

/**
 * Sort sessions newest first by date, then startTime.
 */
export function sortSessionsDesc(sessions) {
  return [...sessions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.startTime || "").localeCompare(a.startTime || "");
  });
}

/**
 * Initialize mobile sidebar drawer behavior.
 */
export function initSidebar() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebar-overlay");
  const menuBtn = document.getElementById("mobile-menu-btn");

  if (!sidebar || !overlay || !menuBtn) return;

  const closeSidebar = () => {
    sidebar.classList.remove("open");
    overlay.classList.remove("open");
  };

  menuBtn.addEventListener("click", () => {
    sidebar.classList.toggle("open");
    overlay.classList.toggle("open");
  });

  overlay.addEventListener("click", closeSidebar);
}

/**
 * Return theme-aware colors for Chart.js.
 */
export function getChartColors() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  return {
    textColor: isDark ? "#9ca3af" : "#4b5563",
    gridColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
    tooltipBg: isDark ? "#1e222d" : "#111827"
  };
}

/**
 * Toggle loading state on a submit button.
 */
export function setButtonLoading(button, isLoading, loadingText = "Saving...") {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner"></span> ${escapeHtml(loadingText)}`;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
    }
  }
}
