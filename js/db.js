// ==========================================================================
// Cloud Firestore CRUD Operations for focusSessions
// ==========================================================================

import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { db } from "./firebase-config.js";
import { sortSessionsDesc } from "./utils.js";

const SESSIONS_COLLECTION = "focusSessions";

/**
 * READ: Fetch all focus sessions belonging to the logged-in user.
 * Sorted newest first on the client so no Firestore composite index is needed.
 */
export async function getAllUserSessions(userId) {
  const q = query(
    collection(db, SESSIONS_COLLECTION),
    where("userId", "==", userId)
  );
  const snapshot = await getDocs(q);
  const sessions = [];
  snapshot.forEach((docSnap) => {
    sessions.push({
      id: docSnap.id,
      ...docSnap.data()
    });
  });
  return sortSessionsDesc(sessions);
}

/**
 * CREATE: Save a new focus session document to Cloud Firestore.
 */
export async function createFocusSession(userId, sessionData) {
  const payload = {
    userId,
    title: sessionData.title.trim(),
    category: sessionData.category,
    date: sessionData.date,
    startTime: sessionData.startTime,
    endTime: sessionData.endTime,
    durationMinutes: Number(sessionData.durationMinutes),
    notes: (sessionData.notes || "").trim(),
    createdAt: serverTimestamp()
  };

  const docRef = await addDoc(collection(db, SESSIONS_COLLECTION), payload);
  return { id: docRef.id, ...payload };
}

/**
 * UPDATE: Edit an existing focus session in Cloud Firestore.
 */
export async function updateFocusSession(sessionId, sessionData) {
  const docRef = doc(db, SESSIONS_COLLECTION, sessionId);
  const payload = {
    title: sessionData.title.trim(),
    category: sessionData.category,
    date: sessionData.date,
    startTime: sessionData.startTime,
    endTime: sessionData.endTime,
    durationMinutes: Number(sessionData.durationMinutes),
    notes: (sessionData.notes || "").trim()
  };
  await updateDoc(docRef, payload);
  return { id: sessionId, ...payload };
}

/**
 * DELETE: Remove a focus session document from Cloud Firestore.
 */
export async function deleteFocusSession(sessionId) {
  await deleteDoc(doc(db, SESSIONS_COLLECTION, sessionId));
}
