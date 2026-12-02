
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import { getStorage } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyCxY6b6D1i5PKe3rAO2UALKBMMmUctmbT4",
  authDomain: "master-link-f6aa0.firebaseapp.com",
  projectId: "master-link-f6aa0",
  storageBucket: "master-link-f6aa0.firebasestorage.app",
  messagingSenderId: "910586733906",
  appId: "1:910586733906:web:3fa68edb6777451912068b"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
