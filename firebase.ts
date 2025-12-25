
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, updateDoc, onSnapshot, query, orderBy, addDoc, where, getDoc, deleteDoc } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyB0YfuKOWNzMZxKmQtvKCoTvIECH3fgR7s",
  authDomain: "nexuspro-b90c4.firebaseapp.com",
  projectId: "nexuspro-b90c4",
  storageBucket: "nexuspro-b90c4.firebasestorage.app",
  messagingSenderId: "540844053986",
  appId: "1:540844053986:web:27bbe4adacd0f78875d5bb"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

// Exportando métodos úteis
export { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  where,
  getDoc,
  deleteDoc
};

export const isFirebaseConfigured = true;