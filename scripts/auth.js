import { auth, googleProvider, db } from "./firebase-config.js";
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

// Default Authorized Team Email-to-Role dictionary (Fallback)
export const DEFAULT_ROLES = {
  "harshvardhanhajgude3244u@gmail.com": "Main Admin",
  "harshhajgude3244u@gmail.com": "Main Admin",
  "harshvardhanhajgude@gmail.com": "Main Admin",
  "sairane45@gmail.com": "Main Admin",
  "anushkabawge25@gmail.com": "Main Admin",
  "anushkabavge25@gmail.com": "Semi-Admin",
  "gurav.vedika22@gmail.com": "Manager",
  "prajyotvmestry05@gmail.com": "Monitor",
  "shravanikadam178@gmail.com": "Monitor",
  "lraut9670@gmail.com": "Attendance",
  "drishadhangale8183@gmail.com": "Grievance",
  "omsaibhalekar2808@gmail.com": "Grievance/Media",
  "kargejanhvi@gmail.com": "Grievance",
  "aalekkanawade01@gmail.com": "Grievance",
  "mariamtoofani8109@gmail.com": "Grievance",
};

export const UNAUTHORIZED_LOGIN_MESSAGE =
  "This System is Secured and You dont have access to login,\nSecurity Check by Harshvardhan Hajgude";

export function isOrganizerEmail(email) {
  return Boolean(email && DEFAULT_ROLES[email.toLowerCase().trim()]);
}

/**
 * Determine user role from Firestore FIRST, then fallback to dictionary
 */
export async function getUserRole(email) {
  if (!email) return "Student";
  const cleanEmail = email.toLowerCase().trim();

  // The organizer allowlist is authoritative, even if an old Student profile
  // was previously written to Firestore for the same email.
  if (DEFAULT_ROLES[cleanEmail]) return DEFAULT_ROLES[cleanEmail];

  try {
    const userRef = doc(db, "users", cleanEmail);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists() && userSnap.data() && userSnap.data().role) {
      return userSnap.data().role;
    }
  } catch (err) {
    console.warn("Firestore role check fallback:", err);
  }

  return "Student";
}

/**
 * Google Sign-In helper - Failproof execution
 */
export async function loginWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const email = (user.email || "").toLowerCase().trim();

  if (!isOrganizerEmail(email)) {
    await signOut(auth);
    const error = new Error(UNAUTHORIZED_LOGIN_MESSAGE);
    error.code = "auth/unauthorized-organizer";
    throw error;
  }

  const role = await getUserRole(email);

  // Background non-blocking user profile sync
  setDoc(
    doc(db, "users", email),
    {
      name: user.displayName || email,
      email: email,
      photoURL: user.photoURL || "",
      role: role,
      lastLogin: new Date().toISOString(),
    },
    { merge: true },
  ).catch((fsErr) => console.warn("Background user sync note:", fsErr));

  return { user, role };
}

/**
 * Logout user
 */
export async function logoutUser() {
  await signOut(auth);
  window.location.href = "../pages/login.html";
}

/**
 * Page Access Guard
 */
export function guardPageAccess(allowedRoles = []) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      if (allowedRoles.length > 0 && !allowedRoles.includes("Public")) {
        window.location.href =
          "login.html?redirect=" + encodeURIComponent(window.location.pathname);
      }
      return;
    }

    const email = (user.email || "").toLowerCase().trim();
    if (!isOrganizerEmail(email)) {
      await signOut(auth);
      alert(UNAUTHORIZED_LOGIN_MESSAGE);
      window.location.href = "login.html";
      return;
    }

    const role = await getUserRole(email);

    // Check permission
    if (allowedRoles.length > 0 && !allowedRoles.includes("Public")) {
      const isMainAdmin = role === "Main Admin";
      const isSemiAdmin = role === "Semi-Admin";
      const hasPermission =
        isMainAdmin ||
        allowedRoles.includes(role) ||
        (isSemiAdmin && allowedRoles.includes("Semi-Admin"));

      if (!hasPermission) {
        alert(
          `Access Denied: Your role (${role}) is not authorized for this portal page.`,
        );
        window.location.href = "../pages/index.html";
        return;
      }
    }

    // Update UI Header User Badge if present
    updateUserNavUI(user, role);
  });
}

/**
 * Render Header User Badge & Logout Button
 */
export function updateUserNavUI(user, role) {
  const userContainer = document.getElementById("nav-user-badge");
  if (!userContainer) return;
  document.body.classList.toggle("organizer-signed-in", Boolean(user));
  const organizerOptions = document.getElementById("organizer-options");
  if (organizerOptions) organizerOptions.hidden = !user;

  if (!user && organizerOptions) {
    userContainer.innerHTML = "";
    return;
  }

  if (user) {
    userContainer.innerHTML = `
      <div class="user-badge-chip">
        <img src="${user.photoURL || "https://via.placeholder.com/32"}" class="user-avatar" alt="Avatar" />
        <div class="user-info">
          <span class="user-name">${user.displayName || user.email.split("@")[0]}</span>
          <span class="user-role-tag">${role}</span>
        </div>
        <button class="btn-logout" onclick="window.handleLogout()" title="Logout">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
        </button>
      </div>
    `;
  } else {
    userContainer.innerHTML = `
      <a href="../pages/login.html" class="btn-login-header">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line></svg>
        Portal Login
      </a>
    `;
  }
}

window.handleLogout = logoutUser;
