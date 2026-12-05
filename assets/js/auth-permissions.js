/**
 * auth-permissions.js — Módulo de permisos por rol (Firebase Modular SDK)
 * No depende de window.firebase (compat SDK)
 * Roles: coordinador | servidor | apoyo | miembro
 */

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const STAFF_ROLES = ['coordinador', 'servidor', 'apoyo'];

const STAFF_PAGES = [
    'tomar-asistencia.html',
    'gestion-grupo.html',
    'tablas.html',
    'historial.html',
    'planificacion.html',
    'metricas.html'
];

const COORDINATOR_ONLY_PAGES = ['admin.html'];

const firebaseConfig = {
    apiKey: "AIzaSyDLl5CLvdaSzZ_K6VXrlJzm4VvN9HQouJo",
    authDomain: "luxto-nsp.firebaseapp.com",
    projectId: "luxto-nsp",
    storageBucket: "luxto-nsp.firebasestorage.app",
    messagingSenderId: "3542836325",
    appId: "1:3542836325:web:cf65cd50edcc431500d28c",
    databaseURL: "https://luxto-nsp-default-rtdb.firebaseio.com"
};

let app;
let auth;
let db;

function getFirebaseApp() {
    if (!app) {
        app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    }
    return app;
}

function getFirebaseAuth() {
    if (!auth) {
        auth = getAuth(getFirebaseApp());
    }
    return auth;
}

function getFirestoreDb() {
    if (!db) {
        db = getFirestore(getFirebaseApp());
    }
    return db;
}

function isStaffPage() {
    const currentPage = window.location.pathname.split('/').pop();
    return STAFF_PAGES.includes(currentPage);
}

function isCoordinatorOnlyPage() {
    const currentPage = window.location.pathname.split('/').pop();
    return COORDINATOR_ONLY_PAGES.includes(currentPage);
}

async function getMemberIdFromAuth(uid) {
    if (!uid) return null;
    try {
        const firestore = getFirestoreDb();
        const snap = await getDoc(doc(firestore, 'uid_map', uid));
        return snap.exists() ? snap.data().memberId : null;
    } catch (error) {
        console.error('Error resolviendo el perfil del usuario:', error);
        return null;
    }
}

async function getUserRole(uid) {
    const memberId = await getMemberIdFromAuth(uid);
    if (!memberId) return null;
    try {
        const firestore = getFirestoreDb();
        const snap = await getDoc(doc(firestore, 'members', memberId));
        return snap.exists() ? (snap.data().rol || snap.data().role || '').toLowerCase() : null;
    } catch (error) {
        console.error('Error consultando el rol del usuario:', error);
        return null;
    }
}

async function checkPermission(uid) {
    const role = await getUserRole(uid);
    if (!role) return false;

    const currentPage = window.location.pathname.split('/').pop();

    if (role === 'coordinador') return true;

    if (['servidor', 'apoyo'].includes(role)) {
        if (COORDINATOR_ONLY_PAGES.includes(currentPage)) return false;
        return STAFF_PAGES.includes(currentPage) || !isStaffPage() && !isCoordinatorOnlyPage();
    }

    return !isStaffPage() && !isCoordinatorOnlyPage();
}

function showAccessDenied(message = 'No tienes permisos para acceder a esta sección') {
    document.body.innerHTML = `
        <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:60vh; text-align:center; padding:24px;">
            <div style="font-size:48px; margin-bottom:16px;">🚫</div>
            <h2 style="color:var(--ink); margin-bottom:12px;">Acceso denegado</h2>
            <p style="color:var(--muted); max-width:400px; margin-bottom:24px;">${message}</p>
            <a href="dashboard.html" style="display:inline-block; margin-top:16px; padding:12px 24px; background:var(--grad); color:white; border-radius:100px; font-weight:700; text-decoration:none;">Volver al Dashboard</a>
        </div>
    `;
}

async function initStaffPermissionCheck() {
    return new Promise((resolve, reject) => {
        const auth = getFirebaseAuth();
        let unsubscribe = () => {};
        unsubscribe = onAuthStateChanged(auth, async (user) => {
            unsubscribe();
            if (!user) {
                window.location.href = 'login.html';
                reject(new Error('Debes iniciar sesión para acceder a esta sección.'));
                return;
            }

            try {
                const hasPermission = await checkPermission(user.uid);
                if (!hasPermission) {
                    const role = await getUserRole(user.uid);
                    const currentPage = window.location.pathname.split('/').pop();
                    let msg = 'No tienes permisos para acceder a esta sección.';
                    if (currentPage === 'admin.html' && role !== 'coordinador') {
                        msg = 'Solo el coordinador puede acceder al Panel de Administración.';
                    }
                    showAccessDenied(msg);
                    reject(new Error(msg));
                    return;
                }

                resolve(user);
            } catch (error) {
                reject(error);
            }
        });
    });
}

export { initStaffPermissionCheck, getUserRole, checkPermission };
export const AuthPermissions = { initStaffPermissionCheck, getUserRole, checkPermission };

// Exponer globalmente para scripts no-module (ej. planificacion.html inline script)
if (typeof window !== 'undefined') {
  window.AuthPermissions = AuthPermissions;
}