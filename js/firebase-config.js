// ==========================================================================
// Firebase Configuration (Firebase v10 Modular SDK — Free Spark Plan)
// ==========================================================================
// HOW TO CONNECT YOUR FIREBASE PROJECT:
// 1. Go to https://console.firebase.google.com/
// 2. Open your project -> Project Settings (gear icon) -> Your apps -> Web app (</>)
// 3. Copy your firebaseConfig object and replace the placeholder values below.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyBy3AAREa5yOIGQXXm58lJ2nNvIjSDGyqo",
  authDomain: "daily-productivity-lo.firebaseapp.com",
  projectId: "daily-productivity-lo",
  storageBucket: "daily-productivity-lo.firebasestorage.app",
  messagingSenderId: "325644150872",
  appId: "1:325644150872:web:04bf1eba187eb0433cc22d"
};

export function isFirebaseConfigured() {
  return (
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith("YOUR_") &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.startsWith("YOUR_")
  );
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
