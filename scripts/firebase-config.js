import { initializeApp } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB_FsUHOgcjypZzifrqiMwffzTd3CuCTkc",
  authDomain: "event-management-211a0.firebaseapp.com",
  projectId: "event-management-211a0",
  storageBucket: "event-management-211a0.firebasestorage.app",
  messagingSenderId: "1069146170650",
  appId: "1:1069146170650:web:909acd42f917a8648878a3",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
