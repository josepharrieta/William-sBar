import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { getClientAuth } from "./client";
import { usesDemoEmulators } from "./app-check";

let db: Firestore | undefined;

export function getClientDb() {
  if (db) return db;
  const app = getClientAuth().app;
  const instance = getFirestore(app);
  const host = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST;
  if (host && usesDemoEmulators(app)) {
    const address = new URL("http://" + host);
    connectFirestoreEmulator(instance, address.hostname, Number(address.port));
  }
  db = instance;
  return instance;
}
