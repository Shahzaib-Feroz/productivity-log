// ==========================================================================
// Sessions & History Page — Full CRUD (Create, Read, Update, Delete)
// ==========================================================================

import { requireAuth } from "./auth.js";
import {
  getAllUserSessions,
  createFocusSession,
  updateFocusSession,
  deleteFocusSession
} from "./db.js";
import {
  formatDuration,
  formatDisplayDate,
  toLocalDateString,
  calculateDurationMinutes,
  getCategoryBadgeClass,
  escapeHtml,
  showToast,
  setButtonLoading
} from "./utils.js";

let currentUser = null;
let allSessions = [];
let pendingDeleteId = null;

requireAuth(async (user) => {
  currentUser = user;
  initAddSessionForm();
  initFilters();
  initEditModal();
  initDeleteModal();
  await fetchAndRenderSessions();
});

async function fetchAndRenderSessions() {
  try {
    allSessions = await getAllUserSessions(currentUser.uid);
    applyFiltersAndRender();
  } catch (error) {
    console.error("Error fetching sessions:", error);
    showToast("Failed to load sessions from Firestore.", "error");
  }
}

/**
 * Shared helper to bind live duration calculation to start/end time inputs.
 */
function bindDurationPreview(startInput, endInput, previewEl) {
  const update = () => {
    const mins = calculateDurationMinutes(startInput.value, endInput.value);
    if (mins === null) {
      previewEl.textContent = "End time must be after start time";
      previewEl.style.color = "var(--danger)";
      previewEl.style.background = "var(--danger-soft)";
    } else {
      previewEl.textContent = `Duration: ${formatDuration(mins)} (${mins} min)`;
      previewEl.style.color = "var(--primary)";
      previewEl.style.background = "var(--primary-soft)";
    }
  };
  startInput.addEventListener("input", update);
  endInput.addEventListener("input", update);
  update();
  return update;
}

function initAddSessionForm() {
  const form = document.getElementById("add-session-form");
  const dateInput = document.getElementById("add-date");
  const startInput = document.getElementById("add-start");
  const endInput = document.getElementById("add-end");
  const previewEl = document.getElementById("add-duration-preview");
  const submitBtn = document.getElementById("add-submit-btn");

  dateInput.value = toLocalDateString();
  startInput.value = "09:00";
  endInput.value = "10:00";

  const refreshPreview = bindDurationPreview(startInput, endInput, previewEl);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const title = document.getElementById("add-title").value.trim();
    const category = document.getElementById("add-category").value;
    const date = dateInput.value;
    const startTime = startInput.value;
    const endTime = endInput.value;
    const notes = document.getElementById("add-notes").value.trim();

    if (!title) {
      showToast("Please enter a session title.", "error");
      return;
    }
    if (!date) {
      showToast("Please select a session date.", "error");
      return;
    }

    const durationMinutes = calculateDurationMinutes(startTime, endTime);
    if (!durationMinutes) {
      showToast("End time must be later than start time.", "error");
      return;
    }

    try {
      setButtonLoading(submitBtn, true, "Saving...");
      await createFocusSession(currentUser.uid, {
        title,
        category,
        date,
        startTime,
        endTime,
        durationMinutes,
        notes
      });
      form.reset();
      dateInput.value = toLocalDateString();
      startInput.value = "09:00";
      endInput.value = "10:00";
      refreshPreview();
      showToast("Focus session added!", "success");
      await fetchAndRenderSessions();
    } catch (error) {
      console.error("Create session error:", error);
      showToast("Could not save session. Please try again.", "error");
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

function initFilters() {
  const searchInput = document.getElementById("filter-search");
  const catSelect = document.getElementById("filter-category");
  const dateInput = document.getElementById("filter-date");
  const clearBtn = document.getElementById("clear-filters-btn");

  searchInput.addEventListener("input", applyFiltersAndRender);
  catSelect.addEventListener("change", applyFiltersAndRender);
  dateInput.addEventListener("change", applyFiltersAndRender);

  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    catSelect.value = "ALL";
    dateInput.value = "";
    applyFiltersAndRender();
  });
}

function applyFiltersAndRender() {
  const searchTerm = document.getElementById("filter-search").value.trim().toLowerCase();
  const category = document.getElementById("filter-category").value;
  const date = document.getElementById("filter-date").value;

  const filtered = allSessions.filter((s) => {
    const matchesSearch =
      !searchTerm ||
      (s.title || "").toLowerCase().includes(searchTerm) ||
      (s.notes || "").toLowerCase().includes(searchTerm);
    const matchesCat = category === "ALL" || s.category === category;
    const matchesDate = !date || s.date === date;
    return matchesSearch && matchesCat && matchesDate;
  });

  renderSessionsTable(filtered);
}

function renderSessionsTable(sessions) {
  const tbody = document.getElementById("sessions-table-body");
  const tableWrap = document.getElementById("sessions-table-wrap");
  const emptyEl = document.getElementById("sessions-empty");
  const countBadge = document.getElementById("sessions-count-badge");

  countBadge.textContent = `${sessions.length} session${sessions.length === 1 ? "" : "s"}`;

  if (sessions.length === 0) {
    tableWrap.classList.add("hidden");
    emptyEl.classList.remove("hidden");
    return;
  }

  tableWrap.classList.remove("hidden");
  emptyEl.classList.add("hidden");

  tbody.innerHTML = sessions
    .map(
      (s) => `
      <tr>
        <td>
          <div class="session-title-cell">${escapeHtml(s.title)}</div>
          ${s.notes ? `<div class="session-notes-cell" title="${escapeHtml(s.notes)}">${escapeHtml(s.notes)}</div>` : ""}
        </td>
        <td><span class="${getCategoryBadgeClass(s.category)}">${escapeHtml(s.category)}</span></td>
        <td>${escapeHtml(formatDisplayDate(s.date))}</td>
        <td>${escapeHtml(s.startTime)} – ${escapeHtml(s.endTime)}</td>
        <td><strong>${formatDuration(s.durationMinutes)}</strong></td>
        <td>
          <div class="table-actions">
            <button class="btn btn-ghost btn-sm" data-edit-id="${escapeHtml(s.id)}" type="button" title="Edit session">
              Edit
            </button>
            <button class="btn btn-ghost btn-sm" style="color: var(--danger);" data-delete-id="${escapeHtml(s.id)}" type="button" title="Delete session">
              Delete
            </button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll("[data-edit-id]").forEach((btn) => {
    btn.addEventListener("click", () => openEditModal(btn.dataset.editId));
  });

  tbody.querySelectorAll("[data-delete-id]").forEach((btn) => {
    btn.addEventListener("click", () => openDeleteModal(btn.dataset.deleteId));
  });
}

// ==========================================================================
// Edit Session Modal
// ==========================================================================
let refreshEditDuration = null;

function initEditModal() {
  const modal = document.getElementById("edit-modal");
  const closeBtn = document.getElementById("close-edit-btn");
  const cancelBtn = document.getElementById("cancel-edit-btn");
  const form = document.getElementById("edit-session-form");
  const startInput = document.getElementById("edit-start");
  const endInput = document.getElementById("edit-end");
  const previewEl = document.getElementById("edit-duration-preview");
  const submitBtn = document.getElementById("edit-submit-btn");

  refreshEditDuration = bindDurationPreview(startInput, endInput, previewEl);

  const closeModal = () => modal.classList.add("hidden");
  closeBtn.addEventListener("click", closeModal);
  cancelBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("edit-id").value;
    const title = document.getElementById("edit-title").value.trim();
    const category = document.getElementById("edit-category").value;
    const date = document.getElementById("edit-date").value;
    const startTime = startInput.value;
    const endTime = endInput.value;
    const notes = document.getElementById("edit-notes").value.trim();

    if (!title) {
      showToast("Session title cannot be empty.", "error");
      return;
    }

    const durationMinutes = calculateDurationMinutes(startTime, endTime);
    if (!durationMinutes) {
      showToast("End time must be later than start time.", "error");
      return;
    }

    try {
      setButtonLoading(submitBtn, true, "Updating...");
      await updateFocusSession(id, {
        title,
        category,
        date,
        startTime,
        endTime,
        durationMinutes,
        notes
      });
      closeModal();
      showToast("Session updated!", "success");
      await fetchAndRenderSessions();
    } catch (error) {
      console.error("Update session error:", error);
      showToast("Failed to update session.", "error");
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

function openEditModal(sessionId) {
  const session = allSessions.find((s) => s.id === sessionId);
  if (!session) return;

  document.getElementById("edit-id").value = session.id;
  document.getElementById("edit-title").value = session.title || "";
  document.getElementById("edit-category").value = session.category || "Study";
  document.getElementById("edit-date").value = session.date || toLocalDateString();
  document.getElementById("edit-start").value = session.startTime || "09:00";
  document.getElementById("edit-end").value = session.endTime || "10:00";
  document.getElementById("edit-notes").value = session.notes || "";

  if (refreshEditDuration) refreshEditDuration();
  document.getElementById("edit-modal").classList.remove("hidden");
}

// ==========================================================================
// Delete Confirmation Modal
// ==========================================================================
function initDeleteModal() {
  const modal = document.getElementById("delete-modal");
  const cancelBtn = document.getElementById("cancel-delete-btn");
  const confirmBtn = document.getElementById("confirm-delete-btn");

  const closeModal = () => {
    pendingDeleteId = null;
    modal.classList.add("hidden");
  };

  cancelBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  confirmBtn.addEventListener("click", async () => {
    if (!pendingDeleteId) return;
    try {
      setButtonLoading(confirmBtn, true, "Deleting...");
      await deleteFocusSession(pendingDeleteId);
      closeModal();
      showToast("Session deleted.", "success");
      await fetchAndRenderSessions();
    } catch (error) {
      console.error("Delete session error:", error);
      showToast("Failed to delete session.", "error");
    } finally {
      setButtonLoading(confirmBtn, false);
    }
  });
}

function openDeleteModal(sessionId) {
  const session = allSessions.find((s) => s.id === sessionId);
  pendingDeleteId = sessionId;
  const label = document.getElementById("delete-session-name");
  if (label) {
    label.textContent = session ? `"${session.title}"` : "this session";
  }
  document.getElementById("delete-modal").classList.remove("hidden");
}
