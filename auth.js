// ==========================================================================
// Firebase Authentication & Protected Route Guard
// ==========================================================================

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db, isFirebaseConfigured } from "./firebase-config.js";
import { showToast, setButtonLoading, initSidebar } from "./utils.js";

/**
 * Convert Firebase Auth error codes into beginner-friendly messages.
 */
export function getFriendlyAuthError(error) {
  const code = error?.code || "";
  switch (code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Invalid email or password. Please try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try logging in.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection.";
    default:
      return error?.message || "Authentication failed. Please try again.";
  }
}

/**
 * Show a form-level alert box on login/signup pages.
 */
function showAuthAlert(elementId, message, type = "error") {
  const box = document.getElementById(elementId);
  if (!box) return;
  box.textContent = message;
  box.className = `alert alert-${type}`;
  box.classList.remove("hidden");
}

function hideAuthAlert(elementId) {
  const box = document.getElementById(elementId);
  if (box) box.classList.add("hidden");
}

/**
 * Redirect already logged-in users away from login/signup pages.
 */
export function redirectIfAuthenticated() {
  if (!isFirebaseConfigured()) {
    showAuthAlert(
      "auth-alert",
      "Firebase is not configured yet. Please add your firebaseConfig in js/firebase-config.js."
    );
    return;
  }

  onAuthStateChanged(auth, (user) => {
    if (user) {
      window.location.href = "dashboard.html";
    }
  });
}

/**
 * Protect private pages: redirect to login.html if unauthenticated.
 * Populates sidebar user profile and wires up Logout with confirmation.
 */
export function requireAuth(onAuthenticated) {
  initSidebar();

  if (!isFirebaseConfigured()) {
    const loader = document.getElementById("page-loader");
    if (loader) loader.classList.add("hidden");
    showToast("Please configure Firebase in js/firebase-config.js", "error", 6000);
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = "login.html";
      return;
    }

    // Load user profile from Firestore (fallback to Auth displayName/email)
    let profile = {
      name: user.displayName || user.email.split("@")[0],
      email: user.email
    };

    try {
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists()) {
        const data = snap.data();
        profile.name = data.name || profile.name;
        profile.email = data.email || profile.email;
      }
    } catch (err) {
      console.warn("Could not fetch Firestore user profile:", err);
    }

    populateUserProfileUI(profile);
    setupLogoutFlow();

    const loader = document.getElementById("page-loader");
    if (loader) loader.classList.add("hidden");

    if (typeof onAuthenticated === "function") {
      onAuthenticated(user, profile);
    }
  });
}

function populateUserProfileUI(profile) {
  const nameEl = document.getElementById("sidebar-user-name");
  const emailEl = document.getElementById("sidebar-user-email");
  const avatarEl = document.getElementById("sidebar-user-avatar");

  if (nameEl) nameEl.textContent = profile.name;
  if (emailEl) emailEl.textContent = profile.email;
  if (avatarEl) {
    const initials = profile.name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
    avatarEl.textContent = initials || "U";
  }
}

function setupLogoutFlow() {
  const logoutBtn = document.getElementById("logout-btn");
  const modal = document.getElementById("logout-modal");
  const cancelBtn = document.getElementById("cancel-logout-btn");
  const confirmBtn = document.getElementById("confirm-logout-btn");

  if (!logoutBtn) return;

  logoutBtn.addEventListener("click", () => {
    if (modal) {
      modal.classList.remove("hidden");
    } else {
      performLogout();
    }
  });

  if (cancelBtn && modal) {
    cancelBtn.addEventListener("click", () => modal.classList.add("hidden"));
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
  }

  if (confirmBtn) {
    confirmBtn.addEventListener("click", async () => {
      setButtonLoading(confirmBtn, true, "Logging out...");
      await performLogout();
    });
  }
}

async function performLogout() {
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (err) {
    showToast("Failed to log out. Please try again.", "error");
  }
}

/**
 * Initialize Login Page Form
 */
export function initLoginPage() {
  redirectIfAuthenticated();

  const form = document.getElementById("login-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAuthAlert("auth-alert");

    if (!isFirebaseConfigured()) {
      showAuthAlert("auth-alert", "Please configure Firebase in js/firebase-config.js first.");
      return;
    }

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const submitBtn = document.getElementById("login-submit-btn");

    if (!email || !password) {
      showAuthAlert("auth-alert", "Please enter both your email and password.");
      return;
    }

    try {
      setButtonLoading(submitBtn, true, "Logging in...");
      await signInWithEmailAndPassword(auth, email, password);
      window.location.href = "dashboard.html";
    } catch (error) {
      setButtonLoading(submitBtn, false);
      showAuthAlert("auth-alert", getFriendlyAuthError(error));
    }
  });
}

/**
 * Initialize Sign Up Page Form
 */
export function initSignupPage() {
  redirectIfAuthenticated();

  const form = document.getElementById("signup-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAuthAlert("auth-alert");

    if (!isFirebaseConfigured()) {
      showAuthAlert("auth-alert", "Please configure Firebase in js/firebase-config.js first.");
      return;
    }

    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const confirmPassword = document.getElementById("signup-confirm-password").value;
    const submitBtn = document.getElementById("signup-submit-btn");

    if (!name || name.length < 2) {
      showAuthAlert("auth-alert", "Please enter your full name (at least 2 characters).");
      return;
    }
    if (!email) {
      showAuthAlert("auth-alert", "Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      showAuthAlert("auth-alert", "Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      showAuthAlert("auth-alert", "Passwords do not match.");
      return;
    }

    try {
      setButtonLoading(submitBtn, true, "Creating account...");
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const user = credential.user;

      await updateProfile(user, { displayName: name });

      // Save user document in Cloud Firestore
      await setDoc(doc(db, "users", user.uid), {
        name,
        email,
        createdAt: serverTimestamp()
      });

      window.location.href = "dashboard.html";
    } catch (error) {
      setButtonLoading(submitBtn, false);
      showAuthAlert("auth-alert", getFriendlyAuthError(error));
    }
  });
}
