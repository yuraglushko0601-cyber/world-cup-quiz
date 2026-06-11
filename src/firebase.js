import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyBr4E7RpJHqugG8az7x8_CJZ8431xCrlzA",
  authDomain: "world-cup-quiz-c49bc.firebaseapp.com",
  databaseURL: "https://world-cup-quiz-c49bc-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "world-cup-quiz-c49bc",
  storageBucket: "world-cup-quiz-c49bc.firebasestorage.app",
  messagingSenderId: "305180954526",
  appId: "1:305180954526:web:cdc20c45858c80c552508f",
  measurementId: "G-X8XXD74KZ7"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
