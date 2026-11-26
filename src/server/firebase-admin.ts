import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { parseServerEnv } from "@/lib/env";

function getApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const env = parseServerEnv(process.env);
  return initializeApp({
    projectId: env.FIREBASE_PROJECT_ID,
    ...(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY
      ? { credential: cert({ projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY }) }
      : {}),
  });
}

export const getDb = () => getFirestore(getApp());
export const getAdminAuth = () => getAuth(getApp());
export const getAdminAppCheck = () => getAppCheck(getApp());
