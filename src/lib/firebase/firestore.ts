import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { getClientAuth } from "./client";

let db: Firestore | undefined;

export function getClientDb() {
  if (db) return db;
  const instance = getFirestore(getClientAuth().app);
  const host = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST;
  if (host) {
    const address = new URL("http://" + host);
    connectFirestoreEmulator(instance, address.hostname, Number(address.port));
  }
  db = instance;
  return instance;
}
