/**
 * firebase-init.js — Configuración única de Firebase + helpers seguros
 * Cargar ANTES de cualquier otro módulo (admin, proyector, asamblea)
 */

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  signInWithEmailAndPassword,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp as fsServerTimestamp,
  writeBatch,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  remove,
  push,
  serverTimestamp as rtdbServerTS,
  get as rtdbGet,
  onDisconnect,
  runTransaction as rtdbRunTransaction
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDLl5CLvdaSzZ_K6VXrlJzm4VvN9HQouJo",
  authDomain: "luxto-nsp.firebaseapp.com",
  projectId: "luxto-nsp",
  storageBucket: "luxto-nsp.firebasestorage.app",
  messagingSenderId: "3542836325",
  appId: "1:3542836325:web:cf65cd50edcc431500d28c",
  databaseURL: "https://luxto-nsp-default-rtdb.firebaseio.com"
};

// Avoid duplicate app initialization
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
// Alias legado para código que usa 'fsdb' (asamblea-engine, proyector-engine, admin)
export const fsdb = db;

// Inicializar compat SDK (cargado via <script> en el HTML) con la misma config
if (typeof window !== 'undefined' && window.firebase) {
  try {
    window.firebase.initializeApp(firebaseConfig);
  } catch (e) {
    // Ya inicializada, ignorar
  }
}

// Resolves to null on modular-only pages instead of polling for an unused compat SDK.
export const compatDb = Promise.resolve(
  typeof window !== 'undefined' && window.firebase?.apps?.length
    ? window.firebase.firestore()
    : null
);
export const rtdb = getDatabase(app);

/* ── Helpers seguros ───────────────────────────────────────── */

// Escapar HTML para prevenir XSS (incluye " y ')
export { esc } from './esc.js';

// Timestamp del servidor (Firestore)
export const fsTS = fsServerTimestamp;

// Timestamp del servidor (RTDB) — función que devuelve el sentinel
export function rtdbTS() { return rtdbServerTS(); }

// Offset de tiempo servidor RTDB (para timers precisos)
let serverTimeOffset = 0;
export async function syncServerTime() {
  try {
    await new Promise((resolve) => {
      const offsetRef = ref(rtdb, '.info/serverTimeOffset');
      let unsub = () => {};
      unsub = onValue(offsetRef, (snap) => {
        serverTimeOffset = snap.val() || 0;
        unsub();
        resolve();
      });
    });
  } catch (e) {
    console.warn('No se pudo sincronizar serverTimeOffset:', e);
    serverTimeOffset = 0;
  }
}
export function serverNow() {
  return Date.now() + serverTimeOffset;
}

// Transacción RTDB genérica
export async function rtdbTx(path, updater) {
  const r = ref(rtdb, path);
  await rtdbRunTransaction(r, (current) => updater(current || null));
}

// Batch Firestore genérico
export function fsBatch() {
  return writeBatch(fsdb);
}

/* ── Resolver memberId desde uid (usa uid_map para nueva arquitectura) ──
   Retorna memberId si existe en uid_map, sino asume uid legacy (Auth UID) */
export async function resolveMemberId(uid) {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(fsdb, "uid_map", uid));
    if (snap.exists() && snap.data().memberId) {
      return snap.data().memberId;
    }
  } catch (e) {
    console.warn("resolveMemberId error:", e.message);
  }
  // Fallback: uid legacy (Auth UID como document ID)
  return uid;
}

// Verificar si usuario es staff (servidor/apoyo/coordinador)
export async function isStaff(uid) {
  const rol = await getUserRole(uid);
  return rol === 'servidor' || rol === 'apoyo' || rol === 'coordinador';
}
export async function isCoordinator(uid) {
  const rol = await getUserRole(uid);
  return rol === 'coordinador';
}

// Obtener rol del usuario actual
export async function getUserRole(uid) {
  try {
    const memberId = await resolveMemberId(uid);
    if (!memberId) return null;
    const snap = await getDoc(doc(fsdb, 'members', memberId));
    return snap.exists() ? snap.data().rol || null : null;
  } catch (error) {
    console.warn('getUserRole error:', error.message);
    return null;
  }
}

/* ── Rutas RTDB canónicas (asamblea) ───────────────────────── */
export const RTDB_PATHS = {
  sesion: 'asamblea/sesion',
  fase: 'asamblea/sesion/fase',
  cola: 'asamblea/sesion/cola',
  indice: 'asamblea/sesion/indice',
  claves: (id) => `asamblea/sesion/claves/${id}`,
  preguntaActual: 'asamblea/preguntaActual',
  respuestas: (qid) => `asamblea/respuestas/${qid}`,
  respuesta: (qid, uid) => `asamblea/respuestas/${qid}/${uid}`,
  conectados: (uid) => `asamblea/conectados/${uid}`,
  puntos: (uid) => `asamblea/sesion/puntos/${uid}`,
  puntosRoot: 'asamblea/sesion/puntos',
  resumen: 'asamblea/sesion/resumen',
  acumulada: 'asamblea/sesion/acumulada',
  rankingGlobal: (uid) => `rankingGlobal/${uid}`,
  rankingGlobalRoot: 'rankingGlobal',
  admins: (uid) => `admins/${uid}`,
  borradores: 'asamblea/borradores',
  hostUid: 'asamblea/sesion/hostUid',
  sesionId: 'asamblea/sesion/sesionId',
  cerradas: (sid, qid) => `asamblea/sesion/cerradas/${sid}/${qid}`,
};

/* ── Rutas RTDB para KAHOOT Sessions (nuevo) ───────────────── */
export const KAHOOT_RTDB_PATHS = {
  sesionActiva: 'kahoot/sesionActiva',           // sessionId de la sesión activa actualmente
  meta: 'asamblea/sesion/meta',                   // {sessionId, titulo} para proyector/celulares
};

/* ── Re-export de SDK para consumidores ─────────────────────── */
export {
  // RTDB
  ref,
  onValue,
  set,
  update,
  remove,
  rtdbGet as get,
  push,
  onDisconnect,
  rtdbRunTransaction as runTransaction,
  rtdbServerTS,
  // Firestore
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  onSnapshot,
  fsServerTimestamp,
  writeBatch,
  // Auth
  onAuthStateChanged,
  signOut,
  signInWithEmailAndPassword,
  sendPasswordResetEmail
};