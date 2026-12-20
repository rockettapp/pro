/**
 * Rocket Pro Web — Firebase Web SDK (Cloud Firestore) Initialization
 * Zero-bundler ES Module using official Firebase JS SDK v10 CDN imports.
 * Ready for static HTTPS hosting (Firebase Hosting, Netlify, Vercel, Cloudflare Pages, GitHub Pages).
 *
 * Como configurar seu próprio projeto Firebase:
 *  1) Defina `window.__ROCKET_PRO_FIREBASE_CONFIG__ = { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId, databaseId }`
 *     antes de carregar `app.js`, OU
 *  2) Use a opção "Configuração Firebase" na tela de Login ou na aba Conta (salvo em localStorage), OU
 *  3) Edite diretamente `DEFAULT_FIREBASE_CONFIG` abaixo.
 */

import {
  initializeApp,
  getApps,
  deleteApp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const FIREBASE_CONFIG_STORAGE_KEY = "rocket_pro_firebase_config_v2";

/**
 * Configuração oficial do Firebase Web SDK (projeto rocket-pro-a43a0).
 */
const firebaseConfig = {
  apiKey: "AIzaSyBPnaxrEJIAhWWLFfnoIRkVNNQSJxfg4uY",
  authDomain: "rocket-pro-a43a0.firebaseapp.com",
  projectId: "rocket-pro-a43a0",
  storageBucket: "rocket-pro-a43a0.firebasestorage.app",
  messagingSenderId: "264472913053",
  appId: "1:264472913053:web:8c822c4ef3a3bf862c6074",
};

export { firebaseConfig };
export const DEFAULT_FIREBASE_CONFIG = firebaseConfig;

export const COLLECTION_CODIGOS_ACESSO = "codigos_acesso";
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const PLAY_REVIEW_CONFIG = {
  REVIEW_ACCESS_CODE: "PLAYTEST",
  REVIEW_DNS_SENTINEL: "PLAYTEST",
  REVIEW_USERNAME: "playreview",
  REVIEW_PASSWORD: "PlayReview2026!",
  isReviewCode(code) {
    return String(code || "").trim().toUpperCase() === this.REVIEW_ACCESS_CODE;
  },
  isReviewDns(dns) {
    const clean = String(dns || "").trim().toUpperCase();
    return (
      clean === this.REVIEW_DNS_SENTINEL ||
      clean === `HTTP://${this.REVIEW_DNS_SENTINEL}` ||
      clean === `HTTPS://${this.REVIEW_DNS_SENTINEL}`
    );
  },
  matchesCredentials(username, password) {
    return (
      String(username || "").trim().toLowerCase() === this.REVIEW_USERNAME &&
      String(password || "") === this.REVIEW_PASSWORD
    );
  },
};

function loadStoredFirebaseConfig() {
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.projectId && parsed.apiKey) {
      return parsed;
    }
  } catch (_) {}
  return null;
}

/**
 * Retorna o objeto `firebaseConfig` efetivo (prioridade: window global > localStorage > padrão).
 */
export function getActiveFirebaseConfig() {
  const runtimeCfg =
    typeof window !== "undefined" && window.__ROCKET_PRO_FIREBASE_CONFIG__
      ? window.__ROCKET_PRO_FIREBASE_CONFIG__
      : null;
  const storedCfg = loadStoredFirebaseConfig();
  const merged = {
    ...DEFAULT_FIREBASE_CONFIG,
    ...(storedCfg || {}),
    ...(runtimeCfg || {}),
  };
  const result = {
    apiKey: String(merged.apiKey || "").trim(),
    authDomain: String(merged.authDomain || "").trim(),
    projectId: String(merged.projectId || "").trim(),
    storageBucket: String(merged.storageBucket || "").trim(),
    messagingSenderId: String(merged.messagingSenderId || "").trim(),
    appId: String(merged.appId || "").trim(),
  };
  const customDbId = String(merged.databaseId || "").trim();
  if (customDbId && customDbId !== "(default)") {
    result.databaseId = customDbId;
  }
  return result;
}

let appInstance = null;
let dbInstance = null;
let dbConfigSignature = "";

export function getRocketDb() {
  const cfg = getActiveFirebaseConfig();
  const signature = JSON.stringify(cfg);
  if (dbInstance && dbConfigSignature === signature) return dbInstance;

  const { databaseId, ...sdkConfig } = cfg;
  const staleApps = getApps().filter((a) => a.name.startsWith("rocket-pro-web"));
  if (staleApps.length && dbConfigSignature !== signature) {
    // Recria a instância se o usuário alterou o firebaseConfig em runtime
    for (const stale of staleApps) {
      deleteApp(stale).catch(() => {});
    }
    appInstance = null;
    dbInstance = null;
  }

  appInstance = initializeApp(sdkConfig, `rocket-pro-web-${Date.now()}`);
  dbInstance =
    databaseId && databaseId !== "(default)"
      ? getFirestore(appInstance, databaseId)
      : getFirestore(appInstance);
  dbConfigSignature = signature;
  return dbInstance;
}

export function saveCustomFirebaseConfig(newConfig) {
  if (!newConfig || typeof newConfig !== "object") {
    throw new Error("Configuração Firebase inválida.");
  }
  const required = ["apiKey", "projectId"];
  for (const field of required) {
    if (!String(newConfig[field] || "").trim()) {
      throw new Error(`O campo "${field}" é obrigatório no firebaseConfig.`);
    }
  }
  const sanitized = {
    apiKey: String(newConfig.apiKey || "").trim(),
    authDomain: String(newConfig.authDomain || "").trim(),
    projectId: String(newConfig.projectId || "").trim(),
    storageBucket: String(newConfig.storageBucket || "").trim(),
    messagingSenderId: String(newConfig.messagingSenderId || "").trim(),
    appId: String(newConfig.appId || "").trim(),
  };
  const customDbId = String(newConfig.databaseId || "").trim();
  if (customDbId && customDbId !== "(default)") {
    sanitized.databaseId = customDbId;
  }
  localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(sanitized));
  dbInstance = null;
  dbConfigSignature = "";
  return sanitized;
}

export function resetCustomFirebaseConfig() {
  localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
  dbInstance = null;
  dbConfigSignature = "";
  return getActiveFirebaseConfig();
}

export function normalizeRocketDnsUrl(rawDns) {
  const trimmed = String(rawDns || "").trim();
  if (!trimmed) return "";
  if (PLAY_REVIEW_CONFIG.isReviewDns(trimmed)) {
    return PLAY_REVIEW_CONFIG.REVIEW_DNS_SENTINEL;
  }
  let scheme = "http://";
  let rest = trimmed;
  if (/^https:\/\//i.test(trimmed)) {
    scheme = "https://";
    rest = trimmed.slice(8);
  } else if (/^http:\/\//i.test(trimmed)) {
    scheme = "http://";
    rest = trimmed.slice(7);
  }
  const cleanedRest = rest
    .replace(/\/+/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/player_api\.php.*$/i, "")
    .replace(/\/+$/, "");
  if (!cleanedRest) return "";
  return `${scheme}${cleanedRest}`;
}

/**
 * Gera uma chave única e determinística por conta + DNS (espelha `buildAccountKey` do Android).
 * Garante isolamento completo de perfis, favoritos e "Continuar Assistindo" entre listas/DNS.
 */
export function buildAccountKey(accessCode, usuario, dns) {
  const cleanCode = String(accessCode || "").trim().toUpperCase();
  const cleanUser = String(usuario || "").trim().toLowerCase();
  const cleanDns = normalizeRocketDnsUrl(dns).toLowerCase();
  const raw = `${cleanCode}|${cleanUser}|${cleanDns}`;
  // Hash FNV-1a 64-bit determinístico síncrono para funcionar sem await em qualquer contexto HTTPS/HTTP
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (h1 >>> 16);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const hex2 = (h2 >>> 0).toString(16).padStart(8, "0");
  const safeHost = cleanDns
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9]/g, "_")
    .slice(0, 18);
  return `acc_${safeHost || "demo"}_${hex1}${hex2}`;
}

/**
 * Consulta o documento exato em `codigos_acesso/{codigoId}` no Cloud Firestore.
 */
export async function fetchAccessCode(codigoId) {
  const cleanId = String(codigoId || "").trim();
  if (PLAY_REVIEW_CONFIG.isReviewCode(cleanId)) {
    return {
      status: "play_review",
      code: {
        id: PLAY_REVIEW_CONFIG.REVIEW_ACCESS_CODE,
        ativo: true,
        dns: PLAY_REVIEW_CONFIG.REVIEW_DNS_SENTINEL,
      },
    };
  }

  if (!cleanId || cleanId.length > 128 || !VALID_ID_REGEX.test(cleanId)) {
    return {
      status: "error",
      message: "O Código de Acesso deve conter apenas letras, números, hífens ou sublinhados.",
    };
  }

  try {
    const db = getRocketDb();
    const candidates = Array.from(
      new Set([cleanId, cleanId.toUpperCase(), cleanId.toLowerCase()])
    );
    let snapshot = null;

    for (const candidate of candidates) {
      const ref = doc(db, COLLECTION_CODIGOS_ACESSO, candidate);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        snapshot = snap;
        break;
      }
    }

    if (!snapshot) {
      return { status: "not_found" };
    }

    const data = snapshot.data() || {};
    const rawAtivo = data.ativo;
    const ativo =
      typeof rawAtivo === "boolean"
        ? rawAtivo
        : typeof rawAtivo === "number"
        ? rawAtivo !== 0
        : String(rawAtivo || "").trim().toLowerCase() === "true" ||
          String(rawAtivo || "").trim() === "1";

    const rawDns = String(data.dns || "").trim();
    const isReviewDns = !rawDns || PLAY_REVIEW_CONFIG.isReviewDns(rawDns);
    const dns = isReviewDns
      ? PLAY_REVIEW_CONFIG.REVIEW_DNS_SENTINEL
      : normalizeRocketDnsUrl(rawDns);

    if (!ativo) return { status: "inactive" };
    if (isReviewDns) {
      return {
        status: "play_review",
        code: { id: snapshot.id, ativo, dns, userId: String(data.userId || "") },
      };
    }
    if (!dns) return { status: "missing_dns" };

    return {
      status: "active",
      code: { id: snapshot.id, ativo, dns, userId: String(data.userId || "") },
    };
  } catch (err) {
    console.warn("RocketPro Firestore lookup error:", err);
    const msg = String(err?.message || "").toLowerCase();
    if (msg.includes("offline") || msg.includes("network") || msg.includes("unavailable")) {
      return {
        status: "error",
        message: "Sem conexão com a internet. Verifique sua rede e tente novamente.",
      };
    }
    return {
      status: "error",
      message:
        "Não foi possível validar o código de acesso no Firestore. Verifique o firebaseConfig ou use o modo demonstração.",
    };
  }
}

/**
 * Cria ou atualiza um código de acesso em `codigos_acesso/{codigoId}`
 * respeitando as regras de segurança em firestore.rules.
 */
export async function saveAccessCode(codigoId, dns, ativo) {
  const cleanId = String(codigoId || "").trim();
  const cleanDns = String(dns || "").trim();
  if (!cleanId || cleanId.length > 128 || !VALID_ID_REGEX.test(cleanId)) {
    throw new Error("Código inválido (1 a 128 caracteres alfanuméricos, _ ou -).");
  }
  if (cleanDns.length < 4 || cleanDns.length > 500) {
    throw new Error("O DNS deve ter entre 4 e 500 caracteres.");
  }

  const db = getRocketDb();
  const ref = doc(db, COLLECTION_CODIGOS_ACESSO, cleanId);
  const existing = await getDoc(ref);

  if (existing.exists()) {
    await updateDoc(ref, {
      ativo: Boolean(ativo),
      dns: cleanDns,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      ativo: Boolean(ativo),
      dns: cleanDns,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}
