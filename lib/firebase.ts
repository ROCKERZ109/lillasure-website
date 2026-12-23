import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator} from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
if (
  process.env.NEXT_PUBLIC_TEST_MODE === "true" &&
  (process.env.NEXT_PUBLIC_PRODUCT_DATABASE !== "test-products" ||
    process.env.NEXT_PUBLIC_ORDER_DATABASE !== "test-orders")
) {
  throw new Error("Test mode requires the test-products and test-orders collections.");
}
// Firebase configuration - replace with your own values
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Initialize Firebase
 const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);
// const functions = getFunctions(app);

// connectFirestoreEmulator(db, "127.0.0.1", 8080);
// connectFunctionsEmulator(functions, "127.0.0.1", 5001);
// console.log(db)
export { app, db };
