/**
 * Rocket Pro Web — Pure JavaScript ES Module (No bundler, No Android APIs)
 * Features:
 *  - Dark/Blue theme (#0B0B0F / #1A73E8)
 *  - Cloud Firestore Access Code lookup + Xtream Codes API + Demo Preview mode
 *  - Up to 4 Profiles with 20 vector SVG avatars
 *  - Auto-advancing Hero Banner Carousel (3s, pause on focus/hover)
 *  - Tabs: Início, TV ao Vivo, Filmes, Séries, Futebol, Conta (+ Buscar & Favoritos)
 *  - HTML5 <video> + hls.js player (replaces native ExoPlayer)
 *  - 100% Keyboard & Smart TV Remote D-Pad spatial navigation
 */

import {
  PLAY_REVIEW_CONFIG,
  fetchAccessCode,
  normalizeRocketDnsUrl,
  getActiveFirebaseConfig,
  saveCustomFirebaseConfig,
  resetCustomFirebaseConfig,
  buildAccountKey,
} from "./firebase-init.js";

// =====================================================================
// CONSTANTS & AVATAR GALLERY (Mirrors RocketProLogo.kt)
// =====================================================================
const STORAGE_KEY = "rocket_pro_web_state_v2";
const LEGACY_STORAGE_KEY = "rocket_pro_web_state_v1";
const MAX_PROFILES = 4;
const HERO_INTERVAL_MS = 3000;

const NAV_TABS = [
  { id: "HOME", label: "Início", icon: "home" },
  { id: "LIVE_TV", label: "TV ao Vivo", icon: "live" },
  { id: "MOVIES", label: "Filmes", icon: "movie" },
  { id: "SERIES", label: "Séries", icon: "series" },
  { id: "FOOTBALL", label: "Futebol", icon: "football" },
  { id: "ACCOUNT", label: "Conta", icon: "account" },
];

const BUFFER_MODES = {
  LOW: { id: "LOW", label: "Baixo (Início rápido)", short: "Baixo", maxBufferLength: 6 },
  NORMAL: { id: "NORMAL", label: "Normal (Recomendado)", short: "Normal", maxBufferLength: 20 },
  HIGH: { id: "HIGH", label: "Alto (Máxima estabilidade)", short: "Alto", maxBufferLength: 45 },
};

const SCREEN_MODES = {
  AUTO: { id: "AUTO", label: "Automático" },
  TV: { id: "TV", label: "TV / Desktop" },
  MOBILE: { id: "MOBILE", label: "Celular" },
};

const AVATAR_GALLERY = [
  { id: "avatar_1_red_smile", num: 1, title: "Sorriso Cinema", c1: "#E50914", c2: "#8B0000", acc: "#FFF5F5", emoji: "smile" },
  { id: "avatar_2_blue_wink", num: 2, title: "Piscando Neon", c1: "#00C6FF", c2: "#0052D4", acc: "#E0F7FA", emoji: "wink" },
  { id: "avatar_3_purple_sunglasses", num: 3, title: "Cyberpunk", c1: "#9D50BB", c2: "#4A00E0", acc: "#00F2FE", emoji: "shades" },
  { id: "avatar_4_cyan_robot", num: 4, title: "Robô Ciano", c1: "#00B4DB", c2: "#004E66", acc: "#64FFDA", emoji: "robot" },
  { id: "avatar_5_gold_ninja", num: 5, title: "Ninja Dourado", c1: "#1A1A24", c2: "#09090D", acc: "#FFD700", emoji: "ninja" },
  { id: "avatar_6_astronaut", num: 6, title: "Astronauta", c1: "#1E3C72", c2: "#0F2027", acc: "#FF512F", emoji: "astro" },
  { id: "avatar_7_space_rocket", num: 7, title: "Foguete", c1: "#FF416C", c2: "#FF4B2B", acc: "#FFE082", emoji: "rocket" },
  { id: "avatar_8_neon_saturn", num: 8, title: "Saturno Neon", c1: "#3A1C71", c2: "#D76D77", acc: "#FFAF7B", emoji: "saturn" },
  { id: "avatar_9_green_alien", num: 9, title: "Alienígena", c1: "#11998E", c2: "#0B4842", acc: "#76FF03", emoji: "alien" },
  { id: "avatar_10_cyber_helmet", num: 10, title: "Capacete Cyber", c1: "#2C3E50", c2: "#000000", acc: "#00E5FF", emoji: "helmet" },
  { id: "avatar_11_gamer_controller", num: 11, title: "Gamer Pro", c1: "#6A11CB", c2: "#2575FC", acc: "#00E676", emoji: "gamer" },
  { id: "avatar_12_royal_crown", num: 12, title: "Coroa Real", c1: "#F7971E", c2: "#B35400", acc: "#FFF59D", emoji: "crown" },
  { id: "avatar_13_hero_mask", num: 13, title: "Herói", c1: "#CB2D3E", c2: "#EF473A", acc: "#FFFFFF", emoji: "mask" },
  { id: "avatar_14_stylized_dragon", num: 14, title: "Dragão", c1: "#93291E", c2: "#200122", acc: "#FFAB00", emoji: "flame" },
  { id: "avatar_15_electric_bolt", num: 15, title: "Raio Elétrico", c1: "#0F0C29", c2: "#302B63", acc: "#FFEA00", emoji: "bolt" },
  { id: "avatar_16_neon_kitty", num: 16, title: "Gatinho Neon", c1: "#FF0844", c2: "#9B0058", acc: "#FFE5EC", emoji: "cat" },
  { id: "avatar_17_adventure_puppy", num: 17, title: "Cachorrinho", c1: "#00B4DB", c2: "#0083B0", acc: "#FFF8E1", emoji: "paw" },
  { id: "avatar_18_lion_king", num: 18, title: "Leão Rei", c1: "#E65C00", c2: "#8E2900", acc: "#FFD54F", emoji: "star" },
  { id: "avatar_19_pop_panda", num: 19, title: "Panda Pop", c1: "#00C9FF", c2: "#2A9D8F", acc: "#FFFFFF", emoji: "panda" },
  { id: "avatar_20_space_fox", num: 20, title: "Raposa", c1: "#FF512F", c2: "#DD2476", acc: "#FFF3E0", emoji: "bolt" },
];

const TRACKED_LEAGUES = [
  { slug: "bra.1", name: "Brasileirão Série A", weight: 100 },
  { slug: "bra.2", name: "Brasileirão Série B", weight: 95 },
  { slug: "bra.copa_do_brasil", name: "Copa do Brasil", weight: 98 },
  { slug: "conmebol.libertadores", name: "CONMEBOL Libertadores", weight: 99 },
  { slug: "conmebol.sudamericana", name: "CONMEBOL Sul-Americana", weight: 94 },
  { slug: "uefa.champions", name: "UEFA Champions League", weight: 97 },
  { slug: "eng.1", name: "Premier League", weight: 89 },
  { slug: "esp.1", name: "LaLiga", weight: 88 },
  { slug: "ita.1", name: "Serie A Italiana", weight: 86 },
  { slug: "ger.1", name: "Bundesliga", weight: 85 },
];

const ADULT_REGEX = /(\+18|18\+|\badult[oa]?s?\b|\bxxx\b|\bporn[oô]?\b|\ber[oó]tic[oa]?s?\b|\bsexo?\b|\bnsfw\b)/i;

// =====================================================================
// STATE
// =====================================================================
const state = {
  credentials: null, // { accessCode, dns, usuario, senha, isDemo }
  accountInfo: null,
  savedLists: [],
  accountsData: {}, // { [accountKey]: { profiles, favorites, watchProgress, hasCompletedOnboarding, selectedVodCat, selectedSeriesCat, selectedLiveCat, activeLiveChannelId, adultPin } }
  activeProfileId: null,
  hasCompletedOnboarding: false,
  isManagingProfiles: false,
  editingProfile: null,
  isCreatingNewProfile: false,
  isFirstOnboardingProfile: false,

  selectedTab: "HOME",
  favoritesFilter: "ALL",
  searchQuery: "",

  liveSearchQuery: "",
  activeLiveChannel: null,
  activeLiveEpg: [],
  previewError: null,
  previewForceNative: false,

  footballSubTab: "TODAY",
  footballMatches: [],
  footballOnlyAvailableInDns: true,
  footballSelectedLeague: "ALL",
  footballLoading: false,
  footballError: null,

  vodCategories: [],
  seriesCategories: [],
  liveCategories: [],
  movies: [],
  series: [],
  liveStreams: [],
  catalogLoading: false,
  catalogError: null,

  unlockedAdult: false,
  bufferMode: "NORMAL",
  screenMode: "AUTO",
  lastTechInfo: null,

  heroIndex: 0,
  heroItems: [],
  heroTimer: null,
  heroPaused: false,

  detailState: null, // { type, card, detail, selectedSeason }
  activePlayback: null, // { title, subtitle, url, isLive, mediaKey, mediaType, contentId, episodeList, epIndex, forceNative }
  hlsMain: null,
  hlsPreview: null,
  playerReturnFocusEl: null,
  toastTimer: null,
  lastFocusedEl: null,
};

// =====================================================================
// SAFE DOM & SECURITY HELPERS
// =====================================================================
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "style" && typeof v === "string") node.style.cssText = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === "dataset" && typeof v === "object") {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else {
      node.setAttribute(k, v === true ? "" : String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

function safeUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "http:" || u.protocol === "https:") return u.href;
  } catch (_) {}
  return "";
}

function svgIcon(name, size = 22) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.1");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const paths = {
    home: [["path", { d: "m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }], ["polyline", { points: "9 22 9 12 15 12 15 22" }]],
    live: [["rect", { x: "2", y: "7", width: "20", height: "15", rx: "2", ry: "2" }], ["polyline", { points: "17 2 12 7 7 2" }]],
    movie: [["rect", { x: "2", y: "2", width: "20", height: "20", rx: "2.18", ry: "2.18" }], ["line", { x1: "7", y1: "2", x2: "7", y2: "22" }], ["line", { x1: "17", y1: "2", x2: "17", y2: "22" }], ["line", { x1: "2", y1: "12", x2: "22", y2: "12" }]],
    series: [["rect", { x: "2", y: "3", width: "20", height: "14", rx: "2" }], ["line", { x1: "8", y1: "21", x2: "16", y2: "21" }], ["line", { x1: "12", y1: "17", x2: "12", y2: "21" }]],
    football: [["circle", { cx: "12", cy: "12", r: "10" }], ["polygon", { points: "12 7 15.5 9.5 14 13.5 10 13.5 8.5 9.5 12 7" }]],
    account: [["circle", { cx: "12", cy: "8", r: "4" }], ["path", { d: "M4 20c0-4 3.6-7 8-7s8 3 8 7" }]],
    play: [["polygon", { points: "6 3 20 12 6 21 6 3", fill: "currentColor" }]],
    info: [["circle", { cx: "12", cy: "12", r: "10" }], ["line", { x1: "12", y1: "16", x2: "12", y2: "12" }], ["line", { x1: "12", y1: "8", x2: "12.01", y2: "8" }]],
    heart: [["path", { d: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z" }]],
    heartFill: [["path", { d: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z", fill: "currentColor" }]],
    back: [["path", { d: "m12 19-7-7 7-7" }], ["path", { d: "M19 12H5" }]],
    chevronLeft: [["polyline", { points: "15 18 9 12 15 6" }]],
    chevronRight: [["polyline", { points: "9 18 15 12 9 6" }]],
    plus: [["line", { x1: "12", y1: "5", x2: "12", y2: "19" }], ["line", { x1: "5", y1: "12", x2: "19", y2: "12" }]],
    edit: [["path", { d: "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" }]],
    refresh: [["path", { d: "M3 12a9 9 0 0 1 15-6.7L21 8" }], ["path", { d: "M21 3v5h-5" }], ["path", { d: "M21 12a9 9 0 0 1-15 6.7L3 16" }], ["path", { d: "M3 21v-5h5" }]],
    lock: [["rect", { width: "18", height: "11", x: "3", y: "11", rx: "2", ry: "2" }], ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4" }]],
    tune: [["line", { x1: "4", y1: "21", x2: "4", y2: "14" }], ["line", { x1: "4", y1: "10", x2: "4", y2: "3" }], ["line", { x1: "12", y1: "21", x2: "12", y2: "12" }], ["line", { x1: "12", y1: "8", x2: "12", y2: "3" }], ["line", { x1: "20", y1: "21", x2: "20", y2: "16" }], ["line", { x1: "20", y1: "12", x2: "20", y2: "3" }], ["line", { x1: "1", y1: "14", x2: "7", y2: "14" }], ["line", { x1: "9", y1: "8", x2: "15", y2: "8" }], ["line", { x1: "17", y1: "16", x2: "23", y2: "16" }]],
    history: [["path", { d: "M3 12a9 9 0 1 0 3-6.7L3 8" }], ["path", { d: "M3 3v5h5" }], ["path", { d: "M12 7v5l4 2" }]],
    logout: [["path", { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }], ["polyline", { points: "16 17 21 12 16 7" }], ["line", { x1: "21", y1: "12", x2: "9", y2: "12" }]],
    list: [["line", { x1: "8", y1: "6", x2: "21", y2: "6" }], ["line", { x1: "8", y1: "12", x2: "21", y2: "12" }], ["line", { x1: "8", y1: "18", x2: "21", y2: "18" }], ["line", { x1: "3", y1: "6", x2: "3.01", y2: "6" }], ["line", { x1: "3", y1: "12", x2: "3.01", y2: "12" }], ["line", { x1: "3", y1: "18", x2: "3.01", y2: "18" }]],
    search: [["circle", { cx: "11", cy: "11", r: "8" }], ["path", { d: "m21 21-4.3-4.3" }]],
    tv: [["rect", { x: "2", y: "7", width: "20", height: "15", rx: "2" }], ["polyline", { points: "17 2 12 7 7 2" }]],
    check: [["polyline", { points: "20 6 9 17 4 12" }]],
  };

  for (const [tag, attrs] of paths[name] || paths.info) {
    const child = document.createElementNS(ns, tag);
    for (const [ak, av] of Object.entries(attrs)) child.setAttribute(ak, av);
    svg.appendChild(child);
  }
  return svg;
}

function resolveAvatar(avatarId) {
  return AVATAR_GALLERY.find((a) => a.id === avatarId) || AVATAR_GALLERY[0];
}

function createAvatarSvg(avatarId) {
  const av = resolveAvatar(avatarId);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");

  const gradId = `av_g_${av.num}_${Math.floor(Math.random() * 10000)}`;
  const defs = document.createElementNS(ns, "defs");
  const lg = document.createElementNS(ns, "linearGradient");
  lg.setAttribute("id", gradId);
  lg.setAttribute("x1", "0%"); lg.setAttribute("y1", "0%");
  lg.setAttribute("x2", "100%"); lg.setAttribute("y2", "100%");
  const s1 = document.createElementNS(ns, "stop"); s1.setAttribute("offset", "0%"); s1.setAttribute("stop-color", av.c1);
  const s2 = document.createElementNS(ns, "stop"); s2.setAttribute("offset", "100%"); s2.setAttribute("stop-color", av.c2);
  lg.appendChild(s1); lg.appendChild(s2); defs.appendChild(lg); svg.appendChild(defs);

  const bg = document.createElementNS(ns, "rect");
  bg.setAttribute("width", "100"); bg.setAttribute("height", "100"); bg.setAttribute("fill", `url(#${gradId})`);
  svg.appendChild(bg);

  const glow = document.createElementNS(ns, "circle");
  glow.setAttribute("cx", "32"); glow.setAttribute("cy", "26"); glow.setAttribute("r", "42");
  glow.setAttribute("fill", "rgba(255,255,255,0.16)");
  svg.appendChild(glow);

  const add = (t, a) => {
    const n = document.createElementNS(ns, t);
    for (const [k, v] of Object.entries(a)) n.setAttribute(k, String(v));
    svg.appendChild(n);
  };

  switch (av.emoji) {
    case "smile":
      add("circle", { cx: 32, cy: 38, r: 8, fill: "#fff" });
      add("circle", { cx: 68, cy: 38, r: 8, fill: "#fff" });
      add("path", { d: "M24 58 Q50 82 76 54", stroke: "#fff", "stroke-width": 8, "stroke-linecap": "round", fill: "none" });
      break;
    case "wink":
      add("circle", { cx: 32, cy: 38, r: 8, fill: "#fff" });
      add("path", { d: "M58 32 L73 38 L58 44", stroke: "#fff", "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" });
      add("path", { d: "M26 58 Q50 80 74 58", stroke: "#fff", "stroke-width": 7, "stroke-linecap": "round", fill: "none" });
      break;
    case "shades":
      add("polygon", { points: "14,32 46,34 42,48 18,46", fill: "#0A0A12", stroke: av.acc, "stroke-width": 3.5 });
      add("polygon", { points: "54,34 86,32 82,46 58,48", fill: "#0A0A12", stroke: av.acc, "stroke-width": 3.5 });
      add("line", { x1: 46, y1: 35, x2: 54, y2: 35, stroke: av.acc, "stroke-width": 4 });
      add("path", { d: "M30 62 Q52 74 70 58", stroke: "#fff", "stroke-width": 6, "stroke-linecap": "round", fill: "none" });
      break;
    case "robot":
      add("line", { x1: 50, y1: 14, x2: 50, y2: 26, stroke: "#fff", "stroke-width": 5 });
      add("circle", { cx: 50, cy: 13, r: 5.5, fill: av.acc });
      add("rect", { x: 20, y: 26, width: 60, height: 54, rx: 12, fill: "#0A192F", stroke: "#fff", "stroke-width": 4 });
      add("circle", { cx: 37, cy: 45, r: 7, fill: av.acc });
      add("circle", { cx: 63, cy: 45, r: 7, fill: av.acc });
      add("line", { x1: 33, y1: 66, x2: 67, y2: 66, stroke: av.acc, "stroke-width": 5, "stroke-linecap": "round" });
      break;
    case "ninja":
      add("line", { x1: 18, y1: 25, x2: 82, y2: 25, stroke: "#E50914", "stroke-width": 6, "stroke-linecap": "round" });
      add("rect", { x: 14, y: 34, width: 72, height: 26, rx: 12, fill: "rgba(255,215,0,0.16)", stroke: av.acc, "stroke-width": 4 });
      add("polygon", { points: "24,43 44,49 30,53", fill: av.acc });
      add("polygon", { points: "76,43 56,49 70,53", fill: av.acc });
      break;
    case "astro":
      add("circle", { cx: 50, cy: 50, r: 34, fill: "#fff" });
      add("rect", { x: 11, y: 40, width: 8, height: 20, rx: 3, fill: av.acc });
      add("rect", { x: 81, y: 40, width: 8, height: 20, rx: 3, fill: av.acc });
      add("rect", { x: 25, y: 32, width: 50, height: 34, rx: 15, fill: "#0F3D70" });
      add("path", { d: "M33 42 Q44 35 58 39", stroke: "#fff", "stroke-width": 4, "stroke-linecap": "round", fill: "none" });
      break;
    case "rocket":
      add("polygon", { points: "42,68 50,88 58,68", fill: av.acc });
      add("polygon", { points: "36,52 22,70 38,68", fill: "#B71C1C" });
      add("polygon", { points: "64,52 78,70 62,68", fill: "#B71C1C" });
      add("path", { d: "M50 14 Q68 38 62 68 L38 68 Q32 38 50 14 Z", fill: "#fff" });
      add("circle", { cx: 50, cy: 43, r: 8.5, fill: "#00C6FF", stroke: "#1A237E", "stroke-width": 3 });
      break;
    case "saturn":
      add("circle", { cx: 50, cy: 50, r: 22, fill: "#FFD194" });
      add("ellipse", { cx: 50, cy: 50, rx: 40, ry: 10, fill: "none", stroke: av.acc, "stroke-width": 5.5, transform: "rotate(-22 50 50)" });
      break;
    case "alien":
      add("path", { d: "M50 16 C84 16 84 56 50 84 C16 56 16 16 50 16 Z", fill: av.acc });
      add("ellipse", { cx: 36, cy: 48, rx: 9, ry: 13, fill: "#070B0D", transform: "rotate(-22 36 48)" });
      add("ellipse", { cx: 64, cy: 48, rx: 9, ry: 13, fill: "#070B0D", transform: "rotate(22 64 48)" });
      break;
    case "crown":
      add("polygon", { points: "18,72 15,34 34,52 50,24 66,52 85,34 82,72", fill: av.acc, stroke: "#fff", "stroke-width": 3, "stroke-linejoin": "round" });
      add("circle", { cx: 50, cy: 58, r: 5, fill: "#E50914" });
      break;
    case "gamer":
      add("path", { d: "M24 34 H76 Q88 34 84 68 Q78 78 66 64 H34 Q22 78 16 68 Q12 34 24 34 Z", fill: "#fff" });
      add("line", { x1: 28, y1: 50, x2: 42, y2: 50, stroke: "#1A1A2E", "stroke-width": 5, "stroke-linecap": "round" });
      add("line", { x1: 35, y1: 43, x2: 35, y2: 57, stroke: "#1A1A2E", "stroke-width": 5, "stroke-linecap": "round" });
      add("circle", { cx: 69, cy: 46, r: 4, fill: "#E50914" });
      add("circle", { cx: 61, cy: 54, r: 4, fill: av.acc });
      break;
    case "bolt":
      add("polygon", { points: "58,12 24,54 48,54 38,88 76,44 52,44", fill: av.acc, stroke: "#fff", "stroke-width": 3 });
      break;
    case "cat":
      add("polygon", { points: "22,50 18,18 42,34 58,34 82,18 78,50", fill: "#fff" });
      add("circle", { cx: 50, cy: 56, r: 28, fill: "#fff" });
      add("circle", { cx: 39, cy: 52, r: 4.5, fill: "#1A1A24" });
      add("circle", { cx: 61, cy: 52, r: 4.5, fill: "#1A1A24" });
      add("circle", { cx: 50, cy: 60, r: 4, fill: "#FF4081" });
      break;
    case "panda":
      add("circle", { cx: 28, cy: 28, r: 12, fill: "#1A1A24" });
      add("circle", { cx: 72, cy: 28, r: 12, fill: "#1A1A24" });
      add("circle", { cx: 50, cy: 54, r: 28, fill: "#fff" });
      add("ellipse", { cx: 38, cy: 50, rx: 8, ry: 10, fill: "#1A1A24" });
      add("ellipse", { cx: 62, cy: 50, rx: 8, ry: 10, fill: "#1A1A24" });
      add("circle", { cx: 38, cy: 48, r: 3, fill: "#fff" });
      add("circle", { cx: 62, cy: 48, r: 3, fill: "#fff" });
      add("circle", { cx: 50, cy: 62, r: 4, fill: "#1A1A24" });
      break;
    default:
      add("polygon", { points: "50,18 59,39 82,41 64,56 70,79 50,67 30,79 36,56 18,41 41,39", fill: av.acc });
      break;
  }
  return svg;
}

// =====================================================================
// PERSISTENCE & ACCOUNT/DNS ISOLATION (Mirrors SessionDataStore + buildAccountKey)
// =====================================================================
function createEmptyAccountBucket() {
  return {
    profiles: [],
    favorites: {},
    watchProgress: {},
    hasCompletedOnboarding: false,
    selectedVodCat: "ALL",
    selectedSeriesCat: "ALL",
    selectedLiveCat: "ALL",
    activeLiveChannelId: null,
    adultPin: "0000",
  };
}

function getCurrentAccountKey(creds = state.credentials) {
  if (!creds) return "anonymous";
  return buildAccountKey(creds.accessCode || "", creds.usuario || "", creds.dns || "");
}

function getAccountBucket(creds = state.credentials) {
  const key = getCurrentAccountKey(creds);
  if (!state.accountsData[key] || typeof state.accountsData[key] !== "object") {
    state.accountsData[key] = createEmptyAccountBucket();
  }
  const bucket = state.accountsData[key];
  if (!Array.isArray(bucket.profiles)) bucket.profiles = [];
  if (!bucket.favorites || typeof bucket.favorites !== "object") bucket.favorites = {};
  if (!bucket.watchProgress || typeof bucket.watchProgress !== "object") bucket.watchProgress = {};
  if (!bucket.selectedVodCat) bucket.selectedVodCat = "ALL";
  if (!bucket.selectedSeriesCat) bucket.selectedSeriesCat = "ALL";
  if (!bucket.selectedLiveCat) bucket.selectedLiveCat = "ALL";
  if (!bucket.adultPin) bucket.adultPin = "0000";
  return bucket;
}

function getProfiles() {
  return getAccountBucket().profiles;
}

function setProfiles(list) {
  getAccountBucket().profiles = Array.isArray(list) ? list : [];
}

function loadPersistedState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && typeof data === "object") {
        state.credentials = data.credentials || null;
        state.savedLists = Array.isArray(data.savedLists) ? data.savedLists : [];
        state.accountsData = data.accountsData && typeof data.accountsData === "object" ? data.accountsData : {};
        state.bufferMode = BUFFER_MODES[data.bufferMode] ? data.bufferMode : "NORMAL";
        state.screenMode = SCREEN_MODES[data.screenMode] ? data.screenMode : "AUTO";
        state.lastTechInfo = data.lastTechInfo || null;
        if (typeof data.footballOnlyAvailableInDns === "boolean") {
          state.footballOnlyAvailableInDns = data.footballOnlyAvailableInDns;
        }
        return;
      }
    }

    // Migração única do formato v1 para isolamento por conta/DNS (v2)
    raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return;
    const legacy = JSON.parse(raw);
    if (legacy && typeof legacy === "object") {
      state.credentials = legacy.credentials || null;
      state.savedLists = Array.isArray(legacy.savedLists) ? legacy.savedLists : [];
      state.bufferMode = BUFFER_MODES[legacy.bufferMode] ? legacy.bufferMode : "NORMAL";
      state.screenMode = SCREEN_MODES[legacy.screenMode] ? legacy.screenMode : "AUTO";
      state.lastTechInfo = legacy.lastTechInfo || null;
      if (state.credentials) {
        const key = getCurrentAccountKey(state.credentials);
        state.accountsData[key] = {
          ...createEmptyAccountBucket(),
          profiles: Array.isArray(legacy.profiles) ? legacy.profiles : [],
          hasCompletedOnboarding: Boolean(legacy.hasCompletedOnboarding),
          favorites: legacy.favorites || {},
          watchProgress: legacy.watchProgress || {},
          adultPin: legacy.adultPin || "0000",
        };
      }
      persistState();
    }
  } catch (_) {}
}

function persistState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        credentials: state.credentials,
        savedLists: state.savedLists,
        accountsData: state.accountsData,
        bufferMode: state.bufferMode,
        screenMode: state.screenMode,
        lastTechInfo: state.lastTechInfo,
        footballOnlyAvailableInDns: state.footballOnlyAvailableInDns,
      })
    );
  } catch (_) {}
}

function getActiveProfile() {
  return getProfiles().find((p) => p.id === state.activeProfileId) || null;
}

function getProfileFavSet() {
  const bucket = getAccountBucket();
  const pid = state.activeProfileId || "default";
  if (!Array.isArray(bucket.favorites[pid])) bucket.favorites[pid] = [];
  return new Set(bucket.favorites[pid]);
}

function itemFavKey(item) {
  return `${item.type}_${item.id}`;
}

function isItemFavorite(item) {
  return getProfileFavSet().has(itemFavKey(item));
}

function toggleFavorite(item) {
  const bucket = getAccountBucket();
  const pid = state.activeProfileId || "default";
  const key = itemFavKey(item);
  const current = new Set(bucket.favorites[pid] || []);
  let added = false;
  if (current.has(key)) current.delete(key);
  else { current.add(key); added = true; }
  bucket.favorites[pid] = Array.from(current);
  persistState();
  showToast(added ? `"${item.title}" adicionado aos favoritos` : `"${item.title}" removido dos favoritos`);
  updateTopFavoritesIcon();
}

function saveWatchProgress(entry) {
  const bucket = getAccountBucket();
  const pid = state.activeProfileId || "default";
  if (!bucket.watchProgress[pid]) bucket.watchProgress[pid] = {};
  bucket.watchProgress[pid][entry.mediaKey] = {
    ...entry,
    updatedAtMs: Date.now(),
  };
  persistState();
}

function removeWatchProgress(mediaKey) {
  const bucket = getAccountBucket();
  const pid = state.activeProfileId || "default";
  if (bucket.watchProgress[pid] && bucket.watchProgress[pid][mediaKey]) {
    delete bucket.watchProgress[pid][mediaKey];
    persistState();
  }
}

function getContinueWatchingList() {
  const bucket = getAccountBucket();
  const pid = state.activeProfileId || "default";
  const map = bucket.watchProgress[pid] || {};
  return Object.values(map)
    .filter((e) => e && e.currentSec > 2 && (!e.durationSec || e.currentSec / e.durationSec < 0.95))
    .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
}

// =====================================================================
// DEMO / PLAYTEST CATALOG (Public Open-Source Test Media)
// =====================================================================
function buildDemoCatalog() {
  const bbb = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";
  const sintel = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4";
  const steel = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4";
  const eleph = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4";
  const hlsTest = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

  const movies = [
    { id: 101, title: "Big Buck Bunny", type: "MOVIE", year: "2026", rating: "8,9", ageRating: "L", categoryId: "anim", categoryName: "Animação", imageUrl: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg?x11217", backdropUrl: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg?x11217", plot: "Uma comédia animada em alta definição sobre um coelho gigante que defende a floresta.", streamUrl: bbb, ext: "mp4" },
    { id: 102, title: "Tears of Steel", type: "MOVIE", year: "2026", rating: "8,4", ageRating: "14", categoryId: "scifi", categoryName: "Ficção Científica", imageUrl: "https://mango.blender.org/wp-content/uploads/2013/05/01_thom_celia_bridge.jpg", backdropUrl: "https://mango.blender.org/wp-content/uploads/2013/05/01_thom_celia_bridge.jpg", plot: "Em Amsterdã futurista, guerreiros e cientistas tentam salvar o mundo de robôs.", streamUrl: steel, ext: "mp4" },
    { id: 103, title: "Sintel", type: "MOVIE", year: "2026", rating: "9,1", ageRating: "12", categoryId: "aventura", categoryName: "Aventura", imageUrl: "https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg", backdropUrl: "https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg", plot: "Uma jovem parte em uma jornada épica para reencontrar seu dragão perdido.", streamUrl: sintel, ext: "mp4" },
    { id: 104, title: "Elephants Dream", type: "MOVIE", year: "2025", rating: "7,8", ageRating: "12", categoryId: "scifi", categoryName: "Ficção Científica", imageUrl: "https://orange.blender.org/wp-content/themes/orange/images/media/gallery/s1_proog.jpg", backdropUrl: "https://orange.blender.org/wp-content/themes/orange/images/media/gallery/s1_proog.jpg", plot: "Dois exploradores atravessam uma máquina surreal repleta de enigmas.", streamUrl: eleph, ext: "mp4" },
    { id: 105, title: "Órbita Azul", type: "MOVIE", year: "2026", rating: "8,6", ageRating: "14", categoryId: "scifi", categoryName: "Ficção Científica", imageUrl: "", backdropUrl: "", plot: "Uma missão orbital de emergência desafia a tripulação a voltar para casa.", streamUrl: steel, ext: "mp4" },
    { id: 106, title: "Fronteira Norte", type: "MOVIE", year: "2026", rating: "8,2", ageRating: "16", categoryId: "acao", categoryName: "Ação", imageUrl: "", backdropUrl: "", plot: "Suspense de ação em alta velocidade no extremo norte.", streamUrl: sintel, ext: "mp4" },
  ];

  const series = [
    {
      id: 201, title: "Crônicas Rocket", type: "SERIES", year: "2026", rating: "9,2", ageRating: "14", categoryId: "scifi_s", categoryName: "Ficção Científica", imageUrl: "", backdropUrl: "",
      plot: "Pilotos espaciais exploram novas fronteiras galácticas e mistérios do tempo.",
      seasons: [
        {
          seasonNumber: 1, name: "Temporada 1",
          episodes: [
            { id: "ep1", episodeNum: 1, title: "S01E01 — Decolagem", duration: "10 min", plot: "A equipe se prepara para a primeira missão interestelar.", streamUrl: bbb, seasonNumber: 1 },
            { id: "ep2", episodeNum: 2, title: "S01E02 — Sinal Perdido", duration: "12 min", plot: "Uma transmissão desconhecida altera a rota.", streamUrl: steel, seasonNumber: 1 },
            { id: "ep3", episodeNum: 3, title: "S01E03 — Horizonte Final", duration: "14 min", plot: "A decisão final para salvar a estação.", streamUrl: sintel, seasonNumber: 1 },
          ],
        },
        {
          seasonNumber: 2, name: "Temporada 2",
          episodes: [
            { id: "ep4", episodeNum: 1, title: "S02E01 — Retorno", duration: "11 min", plot: "A nave retorna com novos dados.", streamUrl: eleph, seasonNumber: 2 },
          ],
        },
      ],
    },
    {
      id: 202, title: "Arena Futebol", type: "SERIES", year: "2026", rating: "8,8", ageRating: "L", categoryId: "doc_s", categoryName: "Esportes", imageUrl: "", backdropUrl: "",
      plot: "Bastidores, histórias e clássicos inesquecíveis do futebol mundial.",
      seasons: [
        {
          seasonNumber: 1, name: "Temporada 1",
          episodes: [
            { id: "fa1", episodeNum: 1, title: "S01E01 — Grandes Finais", duration: "15 min", plot: "As viradas mais marcantes da história.", streamUrl: sintel, seasonNumber: 1 },
          ],
        },
      ],
    },
    {
      id: 203, title: "Guardiões da Néon", type: "SERIES", year: "2026", rating: "8,5", ageRating: "16", categoryId: "acao_s", categoryName: "Ação", imageUrl: "", backdropUrl: "",
      plot: "Nas ruas iluminadas por néon, uma equipe secreta protege a cidade.",
      seasons: [
        {
          seasonNumber: 1, name: "Temporada 1",
          episodes: [
            { id: "gn1", episodeNum: 1, title: "S01E01 — Protocolo Zero", duration: "12 min", plot: "O início da operação noturna.", streamUrl: steel, seasonNumber: 1 },
          ],
        },
      ],
    },
  ];

  const liveStreams = [
    { streamId: 301, num: 1, name: "Rocket Sports HD", categoryId: "esportes", streamIcon: "", streamUrl: hlsTest },
    { streamId: 302, num: 2, name: "SporTV Demo HLS", categoryId: "esportes", streamIcon: "", streamUrl: hlsTest },
    { streamId: 303, num: 3, name: "Premiere Demo HD", categoryId: "esportes", streamIcon: "", streamUrl: hlsTest },
    { streamId: 304, num: 4, name: "ESPN Demo FHD", categoryId: "esportes", streamIcon: "", streamUrl: hlsTest },
    { streamId: 305, num: 5, name: "TNT Demo HD", categoryId: "filmes_tv", streamIcon: "", streamUrl: hlsTest },
    { streamId: 306, num: 6, name: "Rocket Cinema 4K", categoryId: "filmes_tv", streamIcon: "", streamUrl: bbb },
    { streamId: 307, num: 7, name: "Rocket Notícias 24h", categoryId: "noticias", streamIcon: "", streamUrl: hlsTest },
    { streamId: 308, num: 8, name: "Rocket Kids HD", categoryId: "kids", streamIcon: "", streamUrl: bbb },
  ];

  return {
    vodCategories: [
      { categoryId: "anim", categoryName: "Animação" },
      { categoryId: "scifi", categoryName: "Ficção Científica" },
      { categoryId: "aventura", categoryName: "Aventura" },
      { categoryId: "acao", categoryName: "Ação" },
    ],
    seriesCategories: [
      { categoryId: "scifi_s", categoryName: "Ficção Científica" },
      { categoryId: "doc_s", categoryName: "Esportes" },
      { categoryId: "acao_s", categoryName: "Ação" },
    ],
    liveCategories: [
      { categoryId: "esportes", categoryName: "Esportes" },
      { categoryId: "filmes_tv", categoryName: "Filmes & Séries" },
      { categoryId: "noticias", categoryName: "Notícias" },
      { categoryId: "kids", categoryName: "Infantil" },
    ],
    movies,
    series,
    liveStreams,
  };
}

// =====================================================================
// XTREAM CODES API CLIENT (Pure fetch + HTTPS DNS proxy when on HTTPS)
// =====================================================================
const DNS_HTTPS_PROXY_BASE = "https://rocket-dns-proxy.patrickconrado191919.workers.dev/?url=";

function isContinuousStreamUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return false;
  return /\.(m3u8|mp4|ts|m4s|mkv|avi|flv|webm|mov)(\?|$)/i.test(s) || /\/(live|movie|series)\//i.test(s);
}

function isHttpsPageHttpUrl(rawUrl) {
  return (
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    /^http:\/\//i.test(String(rawUrl || "").trim())
  );
}

function shouldUseDnsProxy(rawUrl) {
  const clean = String(rawUrl || "").trim();
  if (!clean || isContinuousStreamUrl(clean)) return false;
  return isHttpsPageHttpUrl(clean);
}

function resolveDnsApiFetchUrl(rawUrl) {
  const clean = String(rawUrl || "").trim();
  if (!shouldUseDnsProxy(clean)) return { fetchUrl: clean, usedProxy: false };
  return {
    fetchUrl: `${DNS_HTTPS_PROXY_BASE}${encodeURIComponent(clean)}`,
    usedProxy: true,
  };
}

function createProxyError(message, { usedProxy = false, proxyBlocked = false, httpStatus = null, cause = null } = {}) {
  const err = new Error(message);
  err.usedProxy = usedProxy;
  err.proxyBlocked = proxyBlocked;
  if (httpStatus !== null) err.httpStatus = httpStatus;
  if (cause) err.cause = cause;
  return err;
}

async function xtreamGet(creds, action = "", extra = {}) {
  const base = normalizeRocketDnsUrl(creds.dns);
  if (!base) throw new Error("Endereço DNS inválido.");
  const url = new URL(`${base}/player_api.php`);
  url.searchParams.set("username", creds.usuario.trim());
  url.searchParams.set("password", creds.senha);
  if (action) url.searchParams.set("action", action);
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      url.searchParams.set(k, String(v));
    }
  }
  const rawApiUrl = url.toString();
  const { fetchUrl, usedProxy } = resolveDnsApiFetchUrl(rawApiUrl);

  let resp;
  try {
    resp = await fetch(fetchUrl, { headers: { Accept: "application/json" } });
  } catch (networkErr) {
    if (usedProxy) {
      throw createProxyError(
        "Não foi possível consultar o DNS HTTP via proxy HTTPS. Verifique sua conexão ou se o provedor/rede está bloqueando o proxy.",
        { usedProxy: true, proxyBlocked: true, cause: networkErr }
      );
    }
    throw networkErr;
  }

  const text = await resp.text();
  const trimmed = text.trim();

  if (!resp.ok) {
    if (usedProxy) {
      const blockedByProvider = resp.status === 401 || resp.status === 403 || resp.status === 407 || resp.status === 429;
      throw createProxyError(
        blockedByProvider
          ? `O provedor bloqueou a consulta via proxy HTTPS (HTTP ${resp.status}). Use um DNS com HTTPS ou tente outra rede.`
          : `Falha ao consultar DNS HTTP via proxy HTTPS (HTTP ${resp.status}). O provedor pode estar offline ou bloqueando o proxy.`,
        { usedProxy: true, proxyBlocked: true, httpStatus: resp.status }
      );
    }
    if (!trimmed) throw new Error(`HTTP ${resp.status}`);
  }

  if (!trimmed) {
    throw createProxyError(
      usedProxy
        ? "O proxy HTTPS recebeu resposta vazia. O provedor pode estar bloqueando requisições via proxy."
        : "Resposta vazia do servidor de streaming.",
      { usedProxy, proxyBlocked: usedProxy }
    );
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (usedProxy && parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.error && !parsed.user_info) {
      throw createProxyError(
        `O proxy HTTPS retornou um bloqueio ou erro do provedor: ${String(parsed.error)}.`,
        { usedProxy: true, proxyBlocked: true }
      );
    }
    return parsed;
  } catch (parseErr) {
    if (parseErr && parseErr.proxyBlocked) throw parseErr;
    const looksLikeHtmlBlock = /<!doctype|<html|captcha|cloudflare|access denied|forbidden|blocked/i.test(trimmed);
    if (usedProxy) {
      throw createProxyError(
        looksLikeHtmlBlock
          ? "O provedor bloqueou o acesso via proxy HTTPS (retornou página de bloqueio em vez de JSON). Use um DNS com HTTPS."
          : "Resposta inválida via proxy HTTPS (não é JSON válido). O provedor pode estar bloqueando o proxy ou o DNS está incorreto.",
        { usedProxy: true, proxyBlocked: true, cause: parseErr }
      );
    }
    throw parseErr;
  }
}

async function validateXtreamCredentials(dns, usuario, senha) {
  try {
    const json = await xtreamGet({ dns, usuario, senha });
    const ui = json && json.user_info;
    if (!ui) return { ok: false, reason: "Credenciais recusadas pelo servidor." };
    const auth = Number(ui.auth || 0);
    if (auth !== 1) return { ok: false, reason: ui.message || "Usuário ou senha inválidos." };
    return {
      ok: true,
      accountInfo: {
        username: String(ui.username || usuario),
        status: String(ui.status || "Active"),
        expDate: ui.exp_date ? Number(ui.exp_date) : null,
        activeConnections: Number(ui.active_cons || 0),
        maxConnections: Number(ui.max_connections || 1),
      },
    };
  } catch (err) {
    if (err && err.usedProxy) {
      return {
        ok: false,
        network: true,
        proxyBlocked: Boolean(err.proxyBlocked),
        reason:
          err.message ||
          "Falha ao consultar DNS HTTP via proxy HTTPS. O provedor pode estar bloqueando o proxy.",
      };
    }
    const mixed = isHttpsPageHttpUrl(normalizeRocketDnsUrl(dns));
    return {
      ok: false,
      network: true,
      reason: mixed
        ? "Bloqueio de segurança HTTPS → HTTP (Mixed Content). Use DNS com HTTPS ou proxy CORS."
        : "Falha ao conectar ao servidor de streaming (verifique DNS, rede ou CORS).",
    };
  }
}

// Mantém a URL original do stream (sem passar vídeo contínuo pelo proxy de DNS)
function buildStreamPlayUrl(creds, type, idOrUrl, ext = "mp4") {
  const clean = String(idOrUrl || "").trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return safeUrl(clean);
  if (creds.isDemo) return "";
  const base = normalizeRocketDnsUrl(creds.dns);
  const u = encodeURIComponent(creds.usuario.trim());
  const p = encodeURIComponent(creds.senha.trim());
  if (type === "LIVE") return `${base}/live/${u}/${p}/${encodeURIComponent(clean)}.m3u8`;
  const cleanExt = String(ext || "mp4").replace(/^\./, "").toLowerCase() || "mp4";
  const folder = type === "SERIES" ? "series" : "movie";
  return `${base}/${folder}/${u}/${p}/${encodeURIComponent(clean)}.${cleanExt}`;
}

function normalizeAge(raw) {
  const s = String(raw || "").trim().toUpperCase();
  if (!s) return "";
  if (s === "L" || s.includes("LIVRE") || s === "G") return "L";
  if (s.includes("18") || s === "R" || s === "TV-MA") return "18";
  if (s.includes("16") || s.includes("15")) return "16";
  if (s.includes("14") || s.includes("13") || s === "PG-13") return "14";
  if (s.includes("12") || s === "PG") return "12";
  if (s.includes("10")) return "10";
  return "";
}

async function loadCatalog(creds) {
  state.catalogLoading = true;
  state.catalogError = null;
  renderCurrentTab();

  if (creds.isDemo) {
    const demo = buildDemoCatalog();
    state.vodCategories = demo.vodCategories;
    state.seriesCategories = demo.seriesCategories;
    state.liveCategories = demo.liveCategories;
    state.movies = demo.movies;
    state.series = demo.series;
    state.liveStreams = demo.liveStreams;
    state.heroItems = [...demo.movies.slice(0, 4), ...demo.series.slice(0, 2)];
    state.heroIndex = 0;
    const savedChId = getAccountBucket(creds).activeLiveChannelId;
    state.activeLiveChannel = savedChId
      ? state.liveStreams.find((c) => c.streamId === savedChId) || null
      : null;
    if (state.footballMatches.length) {
      state.footballMatches = annotateMatchesWithDnsChannels(state.footballMatches);
    }
    state.catalogLoading = false;
    renderCurrentTab();
    return;
  }

  try {
    let firstFetchError = null;
    let failedCount = 0;
    const safeCatalogCall = (action) =>
      xtreamGet(creds, action).catch((err) => {
        failedCount += 1;
        if (!firstFetchError) firstFetchError = err;
        return [];
      });

    const [vodCats, vodStreams, seriesCats, seriesList, liveCats, liveStreams] = await Promise.all([
      safeCatalogCall("get_vod_categories"),
      safeCatalogCall("get_vod_streams"),
      safeCatalogCall("get_series_categories"),
      safeCatalogCall("get_series"),
      safeCatalogCall("get_live_categories"),
      safeCatalogCall("get_live_streams"),
    ]);

    if (failedCount === 6 && firstFetchError) {
      throw firstFetchError;
    }

    const vodMap = Object.fromEntries((Array.isArray(vodCats) ? vodCats : []).map((c) => [String(c.category_id), String(c.category_name)]));
    const serMap = Object.fromEntries((Array.isArray(seriesCats) ? seriesCats : []).map((c) => [String(c.category_id), String(c.category_name)]));

    state.vodCategories = (Array.isArray(vodCats) ? vodCats : []).map((c) => ({
      categoryId: String(c.category_id || ""),
      categoryName: String(c.category_name || "Sem categoria"),
    }));
    state.seriesCategories = (Array.isArray(seriesCats) ? seriesCats : []).map((c) => ({
      categoryId: String(c.category_id || ""),
      categoryName: String(c.category_name || "Sem categoria"),
    }));
    state.liveCategories = (Array.isArray(liveCats) ? liveCats : []).map((c) => ({
      categoryId: String(c.category_id || ""),
      categoryName: String(c.category_name || "Sem categoria"),
    }));

    state.movies = (Array.isArray(vodStreams) ? vodStreams : []).slice(0, 600).map((m, idx) => ({
      id: Number(m.stream_id || idx + 1),
      title: String(m.name || m.title || `Filme #${idx + 1}`),
      type: "MOVIE",
      imageUrl: safeUrl(m.stream_icon || m.cover),
      backdropUrl: safeUrl(m.stream_icon || m.cover),
      rating: m.rating ? String(Number(String(m.rating).replace(",", ".")) || "").replace(".", ",") : "",
      year: (String(m.year || m.name || "").match(/\b(19|20)\d{2}\b/) || [""])[0],
      categoryId: String(m.category_id || ""),
      categoryName: vodMap[String(m.category_id || "")] || "",
      ext: String(m.container_extension || "mp4"),
      ageRating: normalizeAge(m.age_rating || m.rating_age),
      plot: "",
      streamUrl: buildStreamPlayUrl(creds, "MOVIE", m.stream_id, m.container_extension || "mp4"),
    }));

    state.series = (Array.isArray(seriesList) ? seriesList : []).slice(0, 600).map((s, idx) => ({
      id: Number(s.series_id || idx + 1),
      title: String(s.name || s.title || `Série #${idx + 1}`),
      type: "SERIES",
      imageUrl: safeUrl(s.cover || s.stream_icon),
      backdropUrl: safeUrl((Array.isArray(s.backdrop_path) && s.backdrop_path[0]) || s.cover),
      rating: s.rating ? String(Number(String(s.rating).replace(",", ".")) || "").replace(".", ",") : "",
      year: (String(s.releaseDate || s.year || s.name || "").match(/\b(19|20)\d{2}\b/) || [""])[0],
      categoryId: String(s.category_id || ""),
      categoryName: serMap[String(s.category_id || "")] || "",
      plot: String(s.plot || ""),
      ageRating: normalizeAge(s.age_rating),
      seasons: null,
    }));

    state.liveStreams = (Array.isArray(liveStreams) ? liveStreams : []).slice(0, 800).map((ch, idx) => ({
      streamId: Number(ch.stream_id || idx + 1),
      num: Number(ch.num || idx + 1),
      name: String(ch.name || `Canal #${idx + 1}`),
      categoryId: String(ch.category_id || ""),
      streamIcon: safeUrl(ch.stream_icon),
      streamUrl: buildStreamPlayUrl(creds, "LIVE", ch.stream_id, "m3u8"),
    }));

    const savedChId = getAccountBucket(creds).activeLiveChannelId;
    state.activeLiveChannel = savedChId
      ? state.liveStreams.find((c) => c.streamId === savedChId) || null
      : null;
    if (state.footballMatches.length) {
      state.footballMatches = annotateMatchesWithDnsChannels(state.footballMatches);
    }

    const heroes = [...state.movies.slice(0, 5), ...state.series.slice(0, 3)].filter((x) => x.title);
    state.heroItems = heroes.slice(0, 8);
    state.heroIndex = 0;
  } catch (err) {
    state.catalogError =
      err && err.usedProxy && err.message
        ? err.message
        : "Não foi possível carregar o catálogo do servidor.";
  } finally {
    state.catalogLoading = false;
    renderCurrentTab();
  }
}

// =====================================================================
// FOOTBALL API CLIENT (ESPN Soccer Scoreboard — Brasília TZ)
// =====================================================================
function yyyymmddInTz(date, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  });
  return fmt.format(date).replace(/-/g, "");
}

function hhmmInTz(date, timeZone) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone, hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(date);
}

// =====================================================================
// FOOTBALL BROADCASTER MATCHING (Mirrors FootballModelsAndClient.kt)
// =====================================================================
const CANONICAL_BROADCASTERS = [
  "TNT", "Space", "ESPN", "ESPN 2", "ESPN 3", "ESPN 4",
  "SporTV", "SporTV 2", "SporTV 3", "Premiere", "Globo", "SBT",
  "Record", "Band", "BandSports", "CazéTV", "Paramount+",
  "Prime Video", "HBO Max", "Disney+", "Canal GOAT", "Nosso Futebol",
];

function normalizeForMatch(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\+/g, " PLUS ")
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function canonicalizeBroadcasterName(raw) {
  const n = normalizeForMatch(raw);
  if (!n) return "";
  if (/\bESPN\s*4\b/.test(n)) return "ESPN 4";
  if (/\bESPN\s*3\b/.test(n)) return "ESPN 3";
  if (/\bESPN\s*2\b/.test(n)) return "ESPN 2";
  if (/\bESPN\b/.test(n)) return "ESPN";
  if (/\bSPORTV\s*3\b/.test(n)) return "SporTV 3";
  if (/\bSPORTV\s*2\b/.test(n)) return "SporTV 2";
  if (/\bSPORTV\b/.test(n)) return "SporTV";
  if (/\bPREMIERE\b/.test(n)) return "Premiere";
  if (/\bBAND\s*SPORTS\b/.test(n)) return "BandSports";
  if (/\bBAND\b/.test(n)) return "Band";
  if (/\bCAZE\s*TV\b/.test(n)) return "CazéTV";
  if (/\bPARAMOUNT\b/.test(n)) return "Paramount+";
  if (/\bPRIME\s*VIDEO\b/.test(n)) return "Prime Video";
  if (/\bHBO\s*MAX\b/.test(n) || /\bMAX\b/.test(n)) return "HBO Max";
  if (/\bDISNEY\b/.test(n)) return "Disney+";
  if (/\bCANAL\s*GOAT\b|\bGOAT\b/.test(n)) return "Canal GOAT";
  if (/\bNOSSO\s*FUTEBOL\b/.test(n)) return "Nosso Futebol";
  if (/\bGLOBO\b/.test(n)) return "Globo";
  if (/\bSBT\b/.test(n)) return "SBT";
  if (/\bRECORD\b/.test(n)) return "Record";
  if (/\bSPACE\b/.test(n)) return "Space";
  if (/\bTNT\b/.test(n)) return "TNT";
  return raw;
}

function tokenizeChannelName(name) {
  let n = normalizeForMatch(name);
  n = n
    .replace(/\bSPORT\s*TV\b/g, "SPORTV")
    .replace(/\bSPORTV([23])\b/g, "SPORTV $1")
    .replace(/\bESPN([234])\b/g, "ESPN $1")
    .replace(/\bHBOMAX\b/g, "HBO MAX")
    .replace(/\bBANDSPORT(S)?\b/g, "BANDSPORTS")
    .replace(/\bCAZETV\b/g, "CAZE TV")
    .replace(/\bPRIMEVIDEO\b/g, "PRIME VIDEO")
    .replace(/\bNOSSOFUTEBOL\b/g, "NOSSO FUTEBOL")
    .replace(/\bCANALGOAT\b/g, "CANAL GOAT");
  return ` ${n.replace(/\s+/g, " ").trim()} `;
}

function doesChannelMatchBroadcaster(channelName, broadcaster) {
  const tok = tokenizeChannelName(channelName);
  const canon = canonicalizeBroadcasterName(broadcaster);

  // Exclusão de falsos positivos conhecidos
  switch (canon) {
    case "TNT":
      return tok.includes(" TNT ") && !tok.includes(" TNT SERIES ") && !tok.includes(" TNT NOVELAS ");
    case "Space":
      return tok.includes(" SPACE ") && !tok.includes(" DISCOVERY SPACE ");
    case "Globo":
      return tok.includes(" GLOBO ") && !tok.includes(" GLOBO NEWS ") && !tok.includes(" GLOBONEWS ");
    case "SBT":
      return tok.includes(" SBT ") && !tok.includes(" SBT NEWS ");
    case "Record":
      return tok.includes(" RECORD ") && !tok.includes(" RECORD NEWS ");
    case "Band":
      return tok.includes(" BAND ") && !tok.includes(" BAND NEWS ") && !tok.includes(" BANDNEWS ") && !tok.includes(" BANDSPORTS ");
    case "BandSports":
      return tok.includes(" BANDSPORTS ");
    case "Paramount+":
      return tok.includes(" PARAMOUNT ") && !tok.includes(" PARAMOUNT NETWORK ");
    case "Disney+":
      return tok.includes(" DISNEY ") && !tok.includes(" DISNEY CHANNEL ") && !tok.includes(" DISNEY JUNIOR ");
    case "HBO Max":
      return tok.includes(" HBO MAX ") || tok.includes(" MAX ");
    case "Prime Video":
      return tok.includes(" PRIME VIDEO ") || tok.includes(" AMAZON PRIME ");
    case "CazéTV":
      return tok.includes(" CAZE TV ") || tok.includes(" CAZE ");
    case "Canal GOAT":
      return tok.includes(" CANAL GOAT ") || tok.includes(" GOAT ");
    case "Nosso Futebol":
      return tok.includes(" NOSSO FUTEBOL ");
    case "Premiere":
      return tok.includes(" PREMIERE ");
    case "ESPN":
      return tok.includes(" ESPN ") && !/ ESPN [234] /.test(tok);
    case "ESPN 2":
      return tok.includes(" ESPN 2 ");
    case "ESPN 3":
      return tok.includes(" ESPN 3 ");
    case "ESPN 4":
      return tok.includes(" ESPN 4 ");
    case "SporTV":
      return tok.includes(" SPORTV ") && !/ SPORTV [23] /.test(tok);
    case "SporTV 2":
      return tok.includes(" SPORTV 2 ");
    case "SporTV 3":
      return tok.includes(" SPORTV 3 ");
    default: {
      const target = normalizeForMatch(broadcaster);
      return Boolean(target) && tok.includes(` ${target} `);
    }
  }
}

function buildBroadcasterChannelIndex(liveStreams) {
  const index = new Map();
  for (const b of CANONICAL_BROADCASTERS) {
    const matched = liveStreams.filter((ch) => doesChannelMatchBroadcaster(ch.name, b));
    if (matched.length) index.set(b, matched);
  }
  return index;
}

function annotateMatchesWithDnsChannels(matches) {
  const index = buildBroadcasterChannelIndex(state.liveStreams);
  return matches.map((m) => {
    const seenIds = new Set();
    const matchedChannels = [];
    const matchedBroadcasters = [];
    for (const rawB of m.broadcasters || []) {
      const canon = canonicalizeBroadcasterName(rawB);
      const chans = index.get(canon) || state.liveStreams.filter((ch) => doesChannelMatchBroadcaster(ch.name, rawB));
      if (chans.length) {
        if (!matchedBroadcasters.includes(canon)) matchedBroadcasters.push(canon);
        for (const ch of chans) {
          if (!seenIds.has(ch.streamId)) {
            seenIds.add(ch.streamId);
            matchedChannels.push({ broadcaster: canon, channel: ch });
          }
        }
      }
    }
    return {
      ...m,
      matchedChannels,
      matchedBroadcasters,
      isAvailableInDns: matchedChannels.length > 0,
    };
  });
}

function fallbackBroadcasters(leagueName) {
  const n = leagueName.toUpperCase();
  if (n.includes("CHAMPIONS")) return ["TNT", "Space", "HBO Max"];
  if (n.includes("BRASILEIR") && n.includes("B")) return ["Premiere", "SporTV", "Band"];
  if (n.includes("BRASILEIR")) return ["Premiere", "SporTV", "Globo", "CazéTV"];
  if (n.includes("COPA DO BRASIL")) return ["Premiere", "SporTV", "Globo", "Prime Video"];
  if (n.includes("LIBERTADORES")) return ["ESPN", "Paramount+", "Globo"];
  if (n.includes("SUL-AMERICANA")) return ["ESPN", "Paramount+", "SBT"];
  if (n.includes("PREMIER") || n.includes("LALIGA") || n.includes("ITALIA")) return ["ESPN", "ESPN 2", "Disney+"];
  if (n.includes("BUNDESLIGA")) return ["SporTV", "CazéTV", "Band"];
  return ["ESPN", "SporTV"];
}

async function fetchFootballSchedule() {
  state.footballLoading = true;
  state.footballError = null;
  if (state.selectedTab === "FOOTBALL") renderCurrentTab();

  const tz = "America/Sao_Paulo";
  const now = new Date();
  const todayStr = yyyymmddInTz(now, tz);
  const tomorrowDate = new Date(now.getTime() + 86400000);
  const tomorrowStr = yyyymmddInTz(tomorrowDate, tz);
  const rangeParam = `${todayStr}-${yyyymmddInTz(new Date(now.getTime() + 2 * 86400000), tz)}`;

  const byId = new Map();
  let anyOk = false;

  await Promise.all(
    TRACKED_LEAGUES.map(async (lg) => {
      try {
        const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.slug}/scoreboard?dates=${rangeParam}&limit=60`;
        const resp = await fetch(url);
        if (!resp.ok) return;
        const json = await resp.json();
        const leagueLogo = safeUrl(json?.leagues?.[0]?.logos?.[0]?.href || "");
        const events = Array.isArray(json?.events) ? json.events : [];
        anyOk = true;
        for (const ev of events) {
          const comp = ev?.competitions?.[0];
          const competitors = comp?.competitors;
          if (!Array.isArray(competitors) || competitors.length < 2) continue;
          const home = competitors.find((c) => c.homeAway === "home") || competitors[0];
          const away = competitors.find((c) => c.homeAway === "away") || competitors[1];
          const dt = new Date(ev.date || Date.now());
          const evDateStr = yyyymmddInTz(dt, tz);
          const timeStr = hhmmInTz(dt, tz);
          const stType = comp?.status?.type || ev?.status?.type || {};
          const stState = String(stType.state || "").toLowerCase();
          const status = stState === "in" ? "LIVE" : stState === "post" || stType.completed ? "FINISHED" : "UPCOMING";
          const clock = status === "LIVE"
            ? (String(comp?.status?.displayClock || "").trim() || "AO VIVO")
            : status === "FINISHED" ? "Encerrado" : `${timeStr} (Brasília)`;

          const match = {
            id: String(ev.id),
            leagueName: lg.name,
            leagueLogoUrl: leagueLogo,
            homeName: String(home?.team?.shortDisplayName || home?.team?.displayName || "Mandante"),
            homeLogo: safeUrl(home?.team?.logo || ""),
            homeScore: String(home?.score ?? "0"),
            awayName: String(away?.team?.shortDisplayName || away?.team?.displayName || "Visitante"),
            awayLogo: safeUrl(away?.team?.logo || ""),
            awayScore: String(away?.score ?? "0"),
            status,
            clock,
            timeStr,
            startMs: dt.getTime(),
            isToday: evDateStr === todayStr,
            isTomorrow: evDateStr === tomorrowStr,
            broadcasters: fallbackBroadcasters(lg.name),
          };
          if (match.isToday || match.isTomorrow || match.status === "LIVE") {
            const prev = byId.get(match.id);
            if (!prev || lg.weight > prev.weight) byId.set(match.id, { weight: lg.weight, match });
          }
        }
      } catch (_) {}
    })
  );

  const list = Array.from(byId.values())
    .map((x) => x.match)
    .sort((a, b) => {
      if (a.status === "LIVE" && b.status !== "LIVE") return -1;
      if (b.status === "LIVE" && a.status !== "LIVE") return 1;
      return a.startMs - b.startMs;
    });

  state.footballMatches = annotateMatchesWithDnsChannels(list);
  state.footballLoading = false;
  if (!anyOk && list.length === 0) {
    state.footballError = "Não foi possível carregar a tabela de jogos da ESPN no momento.";
  }
  if (state.selectedTab === "FOOTBALL") renderCurrentTab();
}

// =====================================================================
// UI UTILITIES (Toast, Modal, Screen Switching, Adult Gate)
// =====================================================================
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => t.classList.add("hidden"), 2800);
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.add("hidden"));
  const target = document.getElementById(id);
  if (target) target.classList.remove("hidden");
  stopHeroAutoAdvance();
  setTimeout(() => focusFirstInActiveLayer(), 40);
}

function openModal(title, bodyNodes, actionButtons) {
  state.lastFocusedEl = document.activeElement;
  const backdrop = document.getElementById("modal-backdrop");
  const dialog = document.getElementById("modal-dialog");
  dialog.replaceChildren(
    el("h2", { class: "modal-title", text: title }),
    el("div", { class: "modal-body" }, Array.isArray(bodyNodes) ? bodyNodes : [bodyNodes]),
    el("div", { class: "modal-actions" }, actionButtons || [
      el("button", { type: "button", class: "btn btn-primary", "data-focusable": "true", text: "Fechar", onClick: closeModal }),
    ])
  );
  backdrop.classList.remove("hidden");
  setTimeout(() => focusFirstInActiveLayer(), 30);
}

function closeModal() {
  const backdrop = document.getElementById("modal-backdrop");
  backdrop.classList.add("hidden");
  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === "function" && document.body.contains(state.lastFocusedEl)) {
    state.lastFocusedEl.focus();
  }
}

function isAdultCategory(name) {
  return ADULT_REGEX.test(String(name || ""));
}

function requestAdultPin(onSuccess) {
  if (state.unlockedAdult) { onSuccess(); return; }
  const input = el("input", {
    type: "password",
    maxlength: "6",
    class: "text-input text-input-plain",
    "data-focusable": "true",
    placeholder: "Digite o PIN (padrão: 0000)",
  });
  const errEl = el("p", { style: "color:#FF4D4D; margin:0; font-size:0.84rem;" });
  const verify = () => {
    if (input.value === getAccountBucket().adultPin) {
      state.unlockedAdult = true;
      closeModal();
      onSuccess();
    } else {
      errEl.textContent = "PIN incorreto.";
    }
  };
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); verify(); } });
  openModal(
    "Conteúdo Adulto (+18)",
    [el("p", { style: "margin:0;", text: "Digite o PIN de controle parental para acessar esta categoria." }), input, errEl],
    [
      el("button", { type: "button", class: "btn btn-secondary", "data-focusable": "true", text: "Cancelar", onClick: closeModal }),
      el("button", { type: "button", class: "btn btn-primary", "data-focusable": "true", text: "Desbloquear", onClick: verify }),
    ]
  );
}

// =====================================================================
// LOGO FALLBACK (./logo_rocket_pro.png -> ./assets/logo_rocket_pro.png -> Wordmark)
// =====================================================================
function initLogoFallbacks() {
  document.querySelectorAll('img[data-logo-fallback="true"]').forEach((img) => {
    const showWordmark = () => {
      img.classList.add("hidden");
      const fallback = img.nextElementSibling;
      if (fallback && fallback.classList.contains("rocket-wordmark")) {
        fallback.classList.remove("hidden");
      }
    };
    const handleError = () => {
      if (img.dataset.triedAssets !== "1") {
        img.dataset.triedAssets = "1";
        img.src = "./assets/logo_rocket_pro.png";
        return;
      }
      showWordmark();
    };
    img.addEventListener("error", handleError);
    // Caso a imagem já tenha falhado antes da execução do script
    if (img.complete && img.naturalWidth === 0) {
      handleError();
    }
  });
}

// =====================================================================
// LOGIN & ANIMATED 2026 POSTER MOSAIC (with dark/blue ambient fallback)
// =====================================================================
async function fetchLoginPosterUrls() {
  const seen = new Set();
  const urls = [];

  const endpoints = [
    {
      url: "https://itunes.apple.com/search?term=2026&media=movie&entity=movie&limit=16",
      extract: (json) =>
        (Array.isArray(json?.results) ? json.results : [])
          .map((o) => String(o?.artworkUrl100 || "").replace("100x100bb", "400x600bb")),
    },
    {
      url: "https://itunes.apple.com/search?term=2026&media=tvShow&limit=12",
      extract: (json) =>
        (Array.isArray(json?.results) ? json.results : [])
          .map((o) => String(o?.artworkUrl100 || "").replace("100x100bb", "400x600bb")),
    },
  ];

  await Promise.all(
    endpoints.map(async (ep) => {
      try {
        const resp = await fetch(ep.url, { headers: { Accept: "application/json" } });
        if (!resp.ok) return;
        const json = await resp.json();
        for (const raw of ep.extract(json)) {
          const clean = safeUrl(raw);
          if (clean && !seen.has(clean)) {
            seen.add(clean);
            urls.push(clean);
          }
        }
      } catch (_) {}
    })
  );

  if (urls.length < 10) {
    try {
      const resp = await fetch("https://api.tvmaze.com/shows?page=1", {
        headers: { Accept: "application/json" },
      });
      if (resp.ok) {
        const arr = await resp.json();
        for (const item of (Array.isArray(arr) ? arr : []).slice(0, 40)) {
          if (urls.length >= 18) break;
          const clean = safeUrl(item?.image?.medium || "");
          if (clean && !seen.has(clean)) {
            seen.add(clean);
            urls.push(clean);
          }
        }
      }
    } catch (_) {}
  }

  return urls;
}

async function initLoginMosaic() {
  const container = document.getElementById("login-poster-mosaic");
  if (!container) return;
  // Mantém o fundo escuro/azul limpo caso não haja pôsteres carregados (sem quadrados genéricos)
  container.classList.remove("is-ready");
  container.replaceChildren();

  const posterUrls = await fetchLoginPosterUrls();
  if (!posterUrls.length) return;

  let loadedCount = 0;
  for (let r = 0; r < 5; r++) {
    const row = el("div", { class: `mosaic-row ${r % 2 === 1 ? "reverse" : ""}` });
    const shift = (r * 3) % posterUrls.length;
    const shifted = [...posterUrls.slice(shift), ...posterUrls.slice(0, shift)];
    const repeated = [...shifted, ...shifted, ...shifted].slice(0, Math.max(shifted.length * 2, 24));
    for (const url of repeated) {
      const tile = el("div", { class: "mosaic-tile" });
      const img = el("img", {
        src: url,
        alt: "",
        loading: "lazy",
        decoding: "async",
        referrerpolicy: "no-referrer",
      });
      img.addEventListener("load", () => {
        loadedCount += 1;
        if (loadedCount >= 3) {
          container.classList.add("is-ready");
        }
      });
      img.addEventListener("error", () => {
        tile.remove();
      });
      tile.appendChild(img);
      row.appendChild(tile);
    }
    container.appendChild(row);
  }
}

function setLoginLoading(loading) {
  const btn = document.getElementById("btn-login");
  const txt = document.getElementById("btn-login-text");
  btn.disabled = loading;
  txt.textContent = loading ? "Conectando..." : "Entrar";
}

function setLoginError(msg) {
  const banner = document.getElementById("login-error-banner");
  const text = document.getElementById("login-error-text");
  if (!msg) {
    banner.classList.add("hidden");
    text.textContent = "";
  } else {
    text.textContent = msg;
    banner.classList.remove("hidden");
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  setLoginError("");
  const code = document.getElementById("input-codigo-acesso").value.trim();
  const user = document.getElementById("input-usuario").value.trim();
  const pass = document.getElementById("input-senha").value;

  if (!code || !user || !pass) {
    setLoginError("Por favor, preencha o Código de Acesso, Usuário e Senha.");
    return;
  }

  setLoginLoading(true);
  try {
    const lookup = await fetchAccessCode(code);
    if (lookup.status === "not_found") {
      setLoginError("Código de Acesso não encontrado no servidor.");
      return;
    }
    if (lookup.status === "inactive") {
      setLoginError("Este Código de Acesso está inativo.");
      return;
    }
    if (lookup.status === "missing_dns") {
      setLoginError("O Código de Acesso não possui DNS configurado.");
      return;
    }
    if (lookup.status === "error") {
      setLoginError(lookup.message);
      return;
    }

    if (lookup.status === "play_review") {
      if (!PLAY_REVIEW_CONFIG.matchesCredentials(user, pass)) {
        setLoginError("Usuário ou senha inválidos para o código PLAYTEST.");
        return;
      }
      completeLogin({ accessCode: code.toUpperCase(), dns: "PLAYTEST", usuario: user, senha: pass, isDemo: true }, {
        username: user, status: "Active", expDate: null, activeConnections: 1, maxConnections: 2,
      });
      return;
    }

    const auth = await validateXtreamCredentials(lookup.code.dns, user, pass);
    if (!auth.ok) {
      setLoginError(auth.reason || "Usuário ou senha inválidos.");
      return;
    }
    completeLogin(
      { accessCode: code.toUpperCase(), dns: lookup.code.dns, usuario: user, senha: pass, isDemo: false },
      auth.accountInfo
    );
  } finally {
    setLoginLoading(false);
  }
}

function enterDemoMode() {
  completeLogin(
    { accessCode: "PLAYTEST", dns: "PLAYTEST", usuario: "Convidado Web", senha: "", isDemo: true },
    { username: "Convidado Web", status: "Active (Demo)", expDate: null, activeConnections: 1, maxConnections: 4 }
  );
}

function switchAccountRuntimeContext() {
  state.activeProfileId = null;
  state.unlockedAdult = false;
  state.activeLiveChannel = null;
  state.activeLiveEpg = [];
  state.previewError = null;
  state.previewForceNative = false;
  state.movies = [];
  state.series = [];
  state.liveStreams = [];
  state.vodCategories = [];
  state.seriesCategories = [];
  state.liveCategories = [];
  state.heroItems = [];
  state.heroIndex = 0;
  state.footballSelectedLeague = "ALL";
}

function completeLogin(creds, accountInfo) {
  const prevKey = getCurrentAccountKey(state.credentials);
  const nextKey = getCurrentAccountKey(creds);
  if (prevKey !== nextKey) switchAccountRuntimeContext();

  state.credentials = creds;
  state.accountInfo = accountInfo;
  const existingIdx = state.savedLists.findIndex(
    (l) => l.usuario.toLowerCase() === creds.usuario.toLowerCase() && l.dns === creds.dns
  );
  if (existingIdx < 0) {
    state.savedLists.push({ id: `list_${Date.now()}`, name: creds.usuario, ...creds });
  }
  const bucket = getAccountBucket(creds);
  if (bucket.profiles.length === 0 && creds.isDemo) {
    bucket.profiles = [
      { id: "perfil_1", name: "Principal", avatarId: "avatar_1_red_smile" },
      { id: "perfil_2", name: "Família", avatarId: "avatar_6_astronaut" },
      { id: "perfil_3", name: "Kids", avatarId: "avatar_16_neon_kitty" },
    ];
    bucket.hasCompletedOnboarding = true;
  }
  persistState();
  routeAfterAuth();
}

function routeAfterAuth() {
  if (!state.credentials) {
    showScreen("screen-login");
    return;
  }
  const bucket = getAccountBucket();
  if (!bucket.hasCompletedOnboarding && bucket.profiles.length === 0) {
    document.getElementById("welcome-subtitle").textContent =
      `Conectado como ${state.credentials.usuario}. Crie seu primeiro perfil para começar a assistir.`;
    showScreen("screen-welcome");
    return;
  }
  if (!state.activeProfileId) {
    renderProfilesScreen();
    showScreen("screen-profiles");
    return;
  }
  enterMainShell();
}

// =====================================================================
// PROFILES & EDITOR
// =====================================================================
function renderProfilesScreen() {
  const grid = document.getElementById("profiles-grid");
  const title = document.getElementById("profiles-title");
  const sub = document.getElementById("profiles-subtitle");
  const manageLabel = document.getElementById("btn-manage-profiles-label");
  const manageBtn = document.getElementById("btn-manage-profiles");

  title.textContent = state.isManagingProfiles ? "Gerenciar Perfis" : "Quem está assistindo?";
  sub.classList.toggle("hidden", !state.isManagingProfiles);
  manageLabel.textContent = state.isManagingProfiles ? "Concluir" : "Gerenciar Perfis";
  manageBtn.classList.toggle("active", state.isManagingProfiles);

  const profiles = getProfiles();
  grid.replaceChildren();
  for (const profile of profiles.slice(0, MAX_PROFILES)) {
    const avatarBox = el("div", { class: "profile-avatar-box" }, [
      createAvatarSvg(profile.avatarId),
      state.isManagingProfiles
        ? el("div", { class: "profile-manage-overlay" }, [
            el("div", { class: "profile-manage-badge" }, [svgIcon("edit", 18)]),
          ])
        : null,
    ]);
    const card = el("button", {
      type: "button",
      class: "profile-card",
      "data-focusable": "true",
      role: "listitem",
      onClick: () => {
        if (state.isManagingProfiles) openProfileEditor(profile, false, false);
        else {
          state.activeProfileId = profile.id;
          state.isManagingProfiles = false;
          enterMainShell();
        }
      },
    }, [avatarBox, el("span", { class: "profile-name", text: profile.name })]);
    grid.appendChild(card);
  }

  if (profiles.length < MAX_PROFILES) {
    grid.appendChild(
      el("button", {
        type: "button",
        class: "profile-card",
        "data-focusable": "true",
        onClick: () => openProfileEditor({ id: `perfil_${Date.now()}`, name: "", avatarId: AVATAR_GALLERY[profiles.length % AVATAR_GALLERY.length].id }, true, false),
      }, [
        el("div", { class: "profile-avatar-box" }, [svgIcon("plus", 40)]),
        el("span", { class: "profile-name", text: "Adicionar Perfil" }),
      ])
    );
  }
}

function openProfileEditor(profile, isCreating, isFirst) {
  state.editingProfile = { ...profile };
  state.isCreatingNewProfile = isCreating;
  state.isFirstOnboardingProfile = isFirst;

  document.getElementById("editor-title").textContent = isFirst
    ? "Crie seu Primeiro Perfil"
    : isCreating ? "Adicionar Perfil" : "Editar Perfil";
  document.getElementById("input-profile-name").value = isCreating ? "" : profile.name;
  document.getElementById("btn-editor-delete").classList.toggle("hidden", isCreating || getProfiles().length <= 1);

  renderEditorAvatarPreview();
  renderAvatarCatalogGrid();
  showScreen("screen-profile-editor");
}

function renderEditorAvatarPreview() {
  const prev = document.getElementById("editor-avatar-preview");
  prev.replaceChildren(createAvatarSvg(state.editingProfile.avatarId));
}

function renderAvatarCatalogGrid() {
  const grid = document.getElementById("avatar-catalog-grid");
  grid.replaceChildren();
  for (const av of AVATAR_GALLERY) {
    const selected = state.editingProfile.avatarId === av.id;
    const btn = el("button", {
      type: "button",
      class: `avatar-option ${selected ? "selected" : ""}`,
      "data-focusable": "true",
      role: "option",
      "aria-selected": selected ? "true" : "false",
      onClick: () => {
        state.editingProfile.avatarId = av.id;
        renderEditorAvatarPreview();
        renderAvatarCatalogGrid();
      },
    }, [
      el("div", { class: "avatar-option-box" }, [
        createAvatarSvg(av.id),
        selected ? el("span", { class: "avatar-option-check", text: "✓" }) : null,
      ]),
      el("span", { class: "avatar-option-label", text: av.title }),
    ]);
    grid.appendChild(btn);
  }
}

// =====================================================================
// MAIN SHELL (Auto-hiding Horizontal Top Navigation Bar + Mobile Bottom Nav)
// =====================================================================
let topbarHideTimer = null;
let isMouseNearTop = false;
let isPointerInsideTopbar = false;

function isOverlayOpen() {
  return (
    !document.getElementById("modal-backdrop").classList.contains("hidden") ||
    !document.getElementById("overlay-player").classList.contains("hidden") ||
    !document.getElementById("overlay-details").classList.contains("hidden")
  );
}

function isTopbarAutoHideEnabled() {
  const mode = (document.getElementById("app")?.dataset.screenMode || "auto").toLowerCase();
  if (mode === "mobile") return false;
  if (mode === "tv") return true;
  return window.innerWidth > 720;
}

function showTopbar(cancelHide = true) {
  const bar = document.getElementById("main-topbar");
  if (!bar) return;
  if (cancelHide && topbarHideTimer) {
    clearTimeout(topbarHideTimer);
    topbarHideTimer = null;
  }
  bar.classList.add("is-visible");
}

function hideTopbarImmediate() {
  const bar = document.getElementById("main-topbar");
  if (!bar) return;
  if (topbarHideTimer) {
    clearTimeout(topbarHideTimer);
    topbarHideTimer = null;
  }
  if (isTopbarAutoHideEnabled()) {
    bar.classList.remove("is-visible");
  }
}

function scheduleHideTopbar(delayMs = 750) {
  if (!isTopbarAutoHideEnabled()) return;
  if (topbarHideTimer) clearTimeout(topbarHideTimer);
  topbarHideTimer = setTimeout(() => {
    topbarHideTimer = null;
    const bar = document.getElementById("main-topbar");
    if (!bar) return;
    if (isPointerInsideTopbar || isMouseNearTop || bar.contains(document.activeElement)) {
      return;
    }
    bar.classList.remove("is-visible");
  }, delayMs);
}

function getTopbarInteractiveItems() {
  const bar = document.getElementById("main-topbar");
  if (!bar) return [];
  return Array.from(bar.querySelectorAll("nav button, .topbar-actions button")).filter((n) => {
    if (n.disabled) return false;
    const cs = window.getComputedStyle(n);
    return cs.display !== "none" && cs.visibility !== "hidden";
  });
}

function focusActiveTopbarItem() {
  showTopbar(true);
  const nav = document.getElementById("topnav-tabs");
  const activeTabBtn =
    nav?.querySelector(`.nav-item[data-tab-id="${state.selectedTab}"]`) ||
    (state.selectedTab === "SEARCH" ? document.getElementById("btn-top-search") : null) ||
    (state.selectedTab === "FAVORITES" ? document.getElementById("btn-top-favorites") : null) ||
    nav?.querySelector(".nav-item") ||
    getTopbarInteractiveItems()[0];
  if (activeTabBtn) {
    setTimeout(() => focusElement(activeTabBtn), 20);
  }
}

function focusContentFromTopbar() {
  const vp = document.getElementById("tab-viewport");
  const candidates = vp ? getFocusableElements(vp) : [];
  if (candidates.length) {
    focusElement(candidates[0]);
  } else if (vp) {
    vp.focus();
  }
  scheduleHideTopbar(600);
}

function enterMainShell() {
  applyScreenMode();
  renderNavigationBars();
  updateTopFavoritesIcon();
  const topAvatar = document.getElementById("btn-top-profile");
  const profile = getActiveProfile();
  if (profile) topAvatar.replaceChildren(createAvatarSvg(profile.avatarId));
  showScreen("screen-main");
  renderCurrentTab();
  hideTopbarImmediate();
  // Foca diretamente o conteúdo (carrossel / primeiro card) mantendo o topo limpo
  setTimeout(() => {
    const vp = document.getElementById("tab-viewport");
    const contentItems = vp ? getFocusableElements(vp) : [];
    if (contentItems.length) focusElement(contentItems[0]);
  }, 60);
  if (!state.movies.length && !state.catalogLoading) loadCatalog(state.credentials);
  if (!state.footballMatches.length && !state.footballLoading) fetchFootballSchedule();
}

function applyScreenMode() {
  const root = document.getElementById("app");
  root.dataset.screenMode = state.screenMode.toLowerCase();
  if (!isTopbarAutoHideEnabled()) showTopbar(true);
}

function renderNavigationBars() {
  const topNav = document.getElementById("topnav-tabs");
  const bottom = document.getElementById("mobile-bottom-nav");
  if (topNav) topNav.replaceChildren();
  if (bottom) bottom.replaceChildren();

  for (const tab of NAV_TABS) {
    const isActive = state.selectedTab === tab.id;
    if (topNav) {
      topNav.appendChild(
        el("button", {
          type: "button",
          class: `nav-item ${isActive ? "active" : ""}`,
          "data-focusable": "true",
          "data-tab-id": tab.id,
          role: "tab",
          "aria-selected": isActive ? "true" : "false",
          onClick: () => selectTab(tab.id, true),
        }, [svgIcon(tab.icon, 19), el("span", { class: "nav-item-label", text: tab.label })])
      );
    }

    if (bottom) {
      bottom.appendChild(
        el("button", {
          type: "button",
          class: `mobile-nav-btn ${isActive ? "active" : ""}`,
          "data-focusable": "true",
          "data-tab-id": tab.id,
          onClick: () => selectTab(tab.id, false),
        }, [svgIcon(tab.icon, 20), el("span", { text: tab.label })])
      );
    }
  }
}

function updateTopFavoritesIcon() {
  const favBtn = document.getElementById("btn-top-favorites");
  const icon = document.getElementById("top-fav-icon");
  const hasFav = getProfileFavSet().size > 0;
  favBtn.classList.toggle("active", state.selectedTab === "FAVORITES");
  icon.setAttribute("fill", hasFav || state.selectedTab === "FAVORITES" ? "#FBBF24" : "none");
  icon.setAttribute("stroke", hasFav || state.selectedTab === "FAVORITES" ? "#FBBF24" : "currentColor");
}

function selectTab(tabId, fromTopbar = false) {
  if (state.selectedTab !== tabId && state.hlsPreview) {
    destroyHls(state.hlsPreview);
    state.hlsPreview = null;
  }
  state.selectedTab = tabId;
  stopHeroAutoAdvance();
  renderNavigationBars();
  updateTopFavoritesIcon();
  document.getElementById("btn-top-search").classList.toggle("active", tabId === "SEARCH");
  renderCurrentTab();
  window.scrollTo({ top: 0, behavior: "instant" });

  if (fromTopbar && isTopbarAutoHideEnabled()) {
    const newTabBtn = document.querySelector(`#topnav-tabs .nav-item[data-tab-id="${tabId}"]`);
    if (newTabBtn) {
      focusElement(newTabBtn);
      showTopbar(true);
    }
  }
}

function renderCurrentTab() {
  const vp = document.getElementById("tab-viewport");
  if (!vp) return;
  stopHeroAutoAdvance();

  switch (state.selectedTab) {
    case "HOME": renderHomeTab(vp); break;
    case "LIVE_TV": renderLiveTvTab(vp); break;
    case "MOVIES": renderMoviesTab(vp); break;
    case "SERIES": renderSeriesTab(vp); break;
    case "FOOTBALL": renderFootballTab(vp); break;
    case "ACCOUNT": renderAccountTab(vp); break;
    case "SEARCH": renderSearchTab(vp); break;
    case "FAVORITES": renderFavoritesTab(vp); break;
    default: renderHomeTab(vp);
  }
}

// =====================================================================
// TAB: INÍCIO (Auto-advancing Hero Carousel + Rows)
// =====================================================================
function stopHeroAutoAdvance() {
  if (state.heroTimer) { clearInterval(state.heroTimer); state.heroTimer = null; }
}

function startHeroAutoAdvance() {
  stopHeroAutoAdvance();
  if (state.heroItems.length <= 1) return;
  state.heroTimer = setInterval(() => {
    if (state.selectedTab !== "HOME" || state.heroPaused || state.detailState || state.activePlayback) return;
    setHeroIndex((state.heroIndex + 1) % state.heroItems.length);
  }, HERO_INTERVAL_MS);
}

function setHeroIndex(idx) {
  if (!state.heroItems.length) return;
  state.heroIndex = (idx + state.heroItems.length) % state.heroItems.length;
  const track = document.querySelector(".hero-track");
  if (track) track.style.transform = `translateX(-${state.heroIndex * 100}%)`;
  document.querySelectorAll(".hero-dot").forEach((d, i) => d.classList.toggle("active", i === state.heroIndex));
}

function renderHomeTab(vp) {
  vp.replaceChildren();
  if (state.catalogLoading) {
    vp.appendChild(
      el("div", { class: "empty-state", style: "margin:96px 24px;" }, [
        el("div", { class: "rocket-spinner" }, [el("div", { class: "rocket-spinner-track" }), el("div", { class: "rocket-spinner-arc" }), el("span", { class: "rocket-spinner-letter", text: "R" })]),
        el("p", { text: "Carregando catálogo Rocket Pro..." }),
      ])
    );
    return;
  }

  if (state.heroItems.length > 0) {
    const hero = el("section", {
      class: "hero-carousel",
      "aria-label": "Destaques da semana",
      onMouseenter: () => { state.heroPaused = true; },
      onMouseleave: () => { state.heroPaused = false; },
      onFocusin: () => { state.heroPaused = true; },
      onFocusout: () => { state.heroPaused = false; },
    });

    const track = el("div", { class: "hero-track", style: `transform: translateX(-${state.heroIndex * 100}%);` });
    state.heroItems.forEach((item, idx) => {
      const fav = isItemFavorite(item);
      const slide = el("div", { class: "hero-slide" }, [
        item.backdropUrl || item.imageUrl
          ? el("img", { src: item.backdropUrl || item.imageUrl, alt: item.title, class: "hero-backdrop", loading: idx === 0 ? "eager" : "lazy", onError: (e) => e.target.remove() })
          : el("div", { class: "hero-backdrop-fallback" }),
        el("div", { class: "hero-scrim" }),
        el("div", { class: "hero-content" }, [
          el("div", { class: "hero-badges" }, [
            el("span", { class: "badge-rank", text: `TOP ${idx + 1} DA SEMANA` }),
            el("span", { class: "badge-type", text: item.type === "SERIES" ? "Série" : "Filme" }),
            item.ageRating ? el("span", { class: `age-pill age-${item.ageRating}`, text: item.ageRating }) : null,
          ]),
          el("h1", { class: "hero-title", text: item.title }),
          el("div", { class: "hero-meta" }, [
            item.year ? el("span", { text: item.year }) : null,
            item.categoryName ? el("span", { text: `• ${item.categoryName}` }) : null,
            item.rating ? el("span", { style: "color:#FBBF24;", text: `★ ${item.rating}` }) : null,
          ]),
          item.plot ? el("p", { class: "hero-plot", text: item.plot }) : null,
          el("div", { class: "hero-actions" }, [
            el("button", { type: "button", class: "btn btn-primary", "data-focusable": "true", onClick: () => playItemDirect(item) }, [svgIcon("play", 18), el("span", { text: "Assistir" })]),
            el("button", { type: "button", class: "btn btn-secondary", "data-focusable": "true", onClick: () => openDetails(item) }, [svgIcon("info", 18), el("span", { text: "Detalhes" })]),
            el("button", {
              type: "button",
              class: "icon-btn",
              style: "background:rgba(30,30,42,0.85); border:1px solid rgba(255,255,255,0.2);",
              "data-focusable": "true",
              "aria-label": fav ? "Remover dos favoritos" : "Favoritar",
              onClick: (e) => {
                toggleFavorite(item);
                const nowFav = isItemFavorite(item);
                e.currentTarget.replaceChildren(svgIcon(nowFav ? "heartFill" : "heart", 20));
                e.currentTarget.style.color = nowFav ? "#FF4D4D" : "#F5F5F7";
              },
            }, [svgIcon(fav ? "heartFill" : "heart", 20)]),
          ]),
        ]),
      ]);
      track.appendChild(slide);
    });

    hero.appendChild(track);
    if (state.heroItems.length > 1) {
      hero.appendChild(el("button", { type: "button", class: "hero-arrow-btn hero-arrow-prev", "data-focusable": "true", "aria-label": "Slide anterior", onClick: () => setHeroIndex(state.heroIndex - 1) }, [svgIcon("chevronLeft", 22)]));
      hero.appendChild(el("button", { type: "button", class: "hero-arrow-btn hero-arrow-next", "data-focusable": "true", "aria-label": "Próximo slide", onClick: () => setHeroIndex(state.heroIndex + 1) }, [svgIcon("chevronRight", 22)]));
      const dots = el("div", { class: "hero-dots" });
      state.heroItems.forEach((_, idx) => {
        dots.appendChild(el("button", { type: "button", class: `hero-dot ${idx === state.heroIndex ? "active" : ""}`, "data-focusable": "true", "aria-label": `Slide ${idx + 1}`, onClick: () => setHeroIndex(idx) }));
      });
      hero.appendChild(dots);
    }
    vp.appendChild(hero);
    startHeroAutoAdvance();
  }

  const rowsWrap = el("div", { class: "rows-container" });

  // Continue Watching
  const cw = getContinueWatchingList();
  if (cw.length > 0) {
    rowsWrap.appendChild(buildContinueWatchingRow(cw));
  }

  if (state.movies.length > 0) {
    rowsWrap.appendChild(buildCatalogRow("Top Filmes em Alta", state.movies.slice(0, 12), true));
  }
  if (state.series.length > 0) {
    rowsWrap.appendChild(buildCatalogRow("Séries Recomendadas", state.series.slice(0, 12), false));
  }
  if (state.movies.length > 12) {
    rowsWrap.appendChild(buildCatalogRow("Adicionados Recentemente", state.movies.slice(12, 26), false));
  }
  if (!state.movies.length && !state.series.length) {
    rowsWrap.appendChild(
      el("div", { class: "empty-state" }, [
        el("p", { text: state.catalogError || "Nenhum conteúdo disponível nesta lista." }),
        el("button", { type: "button", class: "btn btn-primary", "data-focusable": "true", text: "Recarregar catálogo", onClick: () => loadCatalog(state.credentials) }),
      ])
    );
  }

  vp.appendChild(rowsWrap);
}

function buildContinueWatchingRow(list) {
  const scroll = el("div", { class: "row-scroll" });
  for (const entry of list) {
    const pct = entry.durationSec > 0 ? Math.min(100, Math.max(4, Math.round((entry.currentSec / entry.durationSec) * 100))) : 20;
    scroll.appendChild(
      el("button", {
        type: "button",
        class: "media-card media-card-wide card-focusable",
        "data-focusable": "true",
        onClick: () => promptContinueWatching(entry),
      }, [
        el("div", { class: "media-card-poster" }, [
          entry.posterUrl ? el("img", { src: entry.posterUrl, alt: entry.title, loading: "lazy", onError: (e) => e.target.remove() }) : el("div", { class: "poster-fallback" }, [el("span", { class: "poster-fallback-title", text: entry.title })]),
          el("div", { class: "card-progress-bar" }, [el("div", { class: "card-progress-fill", style: `width:${pct}%` })]),
        ]),
        el("div", { class: "media-card-info" }, [
          el("span", { class: "media-card-title", text: entry.title }),
          el("div", { class: "media-card-sub" }, [el("span", { text: entry.subtitle || `Retomar (${pct}%)` })]),
        ]),
      ])
    );
  }
  return el("section", { class: "catalog-row" }, [
    el("div", { class: "row-header" }, [el("h2", { class: "row-title", text: "Continuar Assistindo" })]),
    scroll,
  ]);
}

function buildMediaCard(item, rank = 0) {
  return el("button", {
    type: "button",
    class: "media-card card-focusable",
    "data-focusable": "true",
    onClick: () => openDetails(item),
  }, [
    el("div", { class: "media-card-poster" }, [
      el("div", { class: "poster-fallback" }, [el("span", { class: "poster-fallback-title", text: item.title })]),
      item.imageUrl ? el("img", { src: item.imageUrl, alt: item.title, loading: "lazy", onError: (e) => e.target.remove() }) : null,
      rank > 0 ? el("span", { class: "card-rank-badge", text: `#${rank}` }) : null,
      item.rating ? el("span", { class: "card-rating-badge", text: `★ ${item.rating}` }) : null,
    ]),
    el("div", { class: "media-card-info" }, [
      el("span", { class: "media-card-title", text: item.title }),
      el("div", { class: "media-card-sub" }, [
        el("span", { text: item.year || (item.type === "SERIES" ? "Série" : "Filme") }),
        item.ageRating ? el("span", { class: `age-pill age-${item.ageRating}`, text: item.ageRating }) : null,
      ]),
    ]),
  ]);
}

function buildCatalogRow(title, items, showRank) {
  const scroll = el("div", { class: "row-scroll" });
  items.forEach((item, idx) => scroll.appendChild(buildMediaCard(item, showRank ? idx + 1 : 0)));
  return el("section", { class: "catalog-row" }, [
    el("div", { class: "row-header" }, [el("h2", { class: "row-title", text: title })]),
    scroll,
  ]);
}

function promptContinueWatching(entry) {
  openModal(
    entry.title,
    el("p", { style: "margin:0;", text: "Deseja continuar de onde parou, recomeçar ou remover da lista?" }),
    [
      el("button", {
        type: "button",
        class: "btn btn-danger-outline",
        "data-focusable": "true",
        text: "Remover da lista",
        onClick: () => {
          removeWatchProgress(entry.mediaKey);
          closeModal();
          showToast(`"${entry.title}" removido de Continuar Assistindo.`);
          renderCurrentTab();
        },
      }),
      el("button", { type: "button", class: "btn btn-secondary", "data-focusable": "true", text: "Do início", onClick: () => { closeModal(); openPlayer({ ...entry, url: entry.streamUrl, startSec: 0 }); } }),
      el("button", { type: "button", class: "btn btn-primary", "data-focusable": "true", text: "Continuar", onClick: () => { closeModal(); openPlayer({ ...entry, url: entry.streamUrl, startSec: entry.currentSec || 0 }); } }),
    ]
  );
}

// =====================================================================
// TAB: TV AO VIVO
// =====================================================================
function renderLiveTvTab(vp) {
  const wrap = el("div", { class: "tab-padded" });
  wrap.appendChild(el("div", { class: "page-header" }, [
    el("div", {}, [
      el("h1", { class: "page-title", text: "TV ao Vivo" }),
      el("p", { class: "page-subtitle", text: `${state.liveStreams.length} canais disponíveis` }),
    ]),
    el("input", {
      type: "search",
      class: "text-input text-input-plain",
      style: "max-width:280px; min-height:44px;",
      "data-focusable": "true",
      placeholder: "Filtrar canal...",
      value: state.liveSearchQuery,
      onInput: (e) => { state.liveSearchQuery = e.target.value; renderLiveChannelList(); },
    }),
  ]));

  const bucket = getAccountBucket();
  const chips = el("div", { class: "chips-row" });
  const cats = [{ categoryId: "ALL", categoryName: "Todos" }, ...state.liveCategories];
  for (const cat of cats) {
    chips.appendChild(el("button", {
      type: "button",
      class: `chip ${bucket.selectedLiveCat === cat.categoryId ? "active" : ""}`,
      "data-focusable": "true",
      text: cat.categoryName,
      onClick: () => {
        if (isAdultCategory(cat.categoryName)) {
          requestAdultPin(() => { bucket.selectedLiveCat = cat.categoryId; persistState(); renderLiveTvTab(vp); });
        } else {
          bucket.selectedLiveCat = cat.categoryId;
          persistState();
          renderLiveTvTab(vp);
        }
      },
    }));
  }
  wrap.appendChild(chips);

  const layout = el("div", { class: "live-layout" });
  const listEl = el("div", { id: "live-channels-list", class: "live-list" });
  const preview = el("div", { id: "live-preview-panel", class: "live-preview-panel" });
  layout.appendChild(listEl);
  layout.appendChild(preview);
  wrap.appendChild(layout);

  vp.replaceChildren(wrap);
  renderLiveChannelList();
  renderLivePreviewPanel();
}

function renderLiveChannelList() {
  const listEl = document.getElementById("live-channels-list");
  if (!listEl) return;
  const bucket = getAccountBucket();
  const q = state.liveSearchQuery.trim().toLowerCase();
  const filtered = state.liveStreams.filter((ch) => {
    if (bucket.selectedLiveCat !== "ALL" && ch.categoryId !== bucket.selectedLiveCat) return false;
    if (q && !ch.name.toLowerCase().includes(q)) return false;
    return true;
  });

  listEl.replaceChildren();
  if (!filtered.length) {
    listEl.appendChild(el("div", { class: "empty-state", text: "Nenhum canal encontrado." }));
    return;
  }

  for (const ch of filtered.slice(0, 150)) {
    const active = state.activeLiveChannel && state.activeLiveChannel.streamId === ch.streamId;
    listEl.appendChild(
      el("button", {
        type: "button",
        class: `channel-card ${active ? "active" : ""}`,
        "data-focusable": "true",
        onClick: () => selectLiveChannel(ch),
      }, [
        el("div", { class: "channel-logo-box" }, [
          ch.streamIcon ? el("img", { src: ch.streamIcon, alt: ch.name, onError: (e) => { e.target.replaceWith(document.createTextNode(String(ch.num))); } }) : String(ch.num),
        ]),
        el("div", { class: "channel-meta" }, [
          el("div", { class: "channel-name", text: ch.name }),
          el("div", { class: "channel-sub", text: `Canal ${ch.num}` }),
        ]),
        svgIcon("play", 18),
      ])
    );
  }
}

function selectLiveChannel(ch) {
  state.activeLiveChannel = ch;
  state.activeLiveEpg = [];
  state.previewError = null;
  state.previewForceNative = false;
  getAccountBucket().activeLiveChannelId = ch.streamId;
  persistState();
  renderLiveChannelList();
  renderLivePreviewPanel();
  if (state.credentials && !state.credentials.isDemo) {
    xtreamGet(state.credentials, "get_short_epg", { stream_id: ch.streamId, limit: 3 })
      .then((res) => {
        const arr = res?.epg_listings || [];
        state.activeLiveEpg = arr.map((e) => ({
          title: tryDecodeBase64(e.title),
          start: String(e.start || "").slice(11, 16),
          end: String(e.end || "").slice(11, 16),
        }));
        if (state.selectedTab === "LIVE_TV" && state.activeLiveChannel?.streamId === ch.streamId) {
          renderLivePreviewPanel();
        }
      }).catch(() => {});
  }
}

function tryDecodeBase64(str) {
  const s = String(str || "");
  try {
    if (/^[A-Za-z0-9+/=]+$/.test(s) && s.length % 4 === 0 && s.length >= 8) {
      return decodeURIComponent(escape(atob(s)));
    }
  } catch (_) {}
  return s;
}

function renderLivePreviewPanel() {
  const panel = document.getElementById("live-preview-panel");
  if (!panel) return;
  if (state.hlsPreview) { destroyHls(state.hlsPreview); state.hlsPreview = null; }
  const ch = state.activeLiveChannel;
  if (!ch) {
    panel.replaceChildren(
      el("div", { class: "live-preview-stage" }, [
        el("div", { class: "live-preview-placeholder" }, [svgIcon("tv", 44), el("p", { text: "Selecione um canal para assistir ao vivo." })]),
      ])
    );
    return;
  }

  const video = el("video", { playsinline: true, controls: true, autoplay: true });
  const stage = el("div", { class: "live-preview-stage" }, [video]);

  const showPreviewError = (errInfo) => {
    const existing = stage.querySelector(".live-preview-error");
    if (existing) existing.remove();
    stage.appendChild(
      el("div", { class: "live-preview-error", role: "alert" }, [
        el("strong", { text: errInfo.title || "Erro de reprodução" }),
        el("p", { text: errInfo.message || "Falha de rede ou CORS ao carregar a transmissão." }),
        el("div", { class: "live-preview-error-actions" }, [
          el("button", {
            type: "button",
            class: "btn btn-outline-sm",
            "data-focusable": "true",
            text: "Tentar HLS.js",
            onClick: () => { state.previewForceNative = false; state.previewError = null; renderLivePreviewPanel(); },
          }),
          el("button", {
            type: "button",
            class: "btn btn-outline-sm",
            "data-focusable": "true",
            text: "Usar <video> nativo",
            onClick: () => { state.previewForceNative = true; state.previewError = null; renderLivePreviewPanel(); },
          }),
        ]),
      ])
    );
  };

  state.hlsPreview = attachStreamToVideo(video, ch.streamUrl, {
    isLive: true,
    forceNative: state.previewForceNative,
    onError: showPreviewError,
    onReady: () => {
      const existing = stage.querySelector(".live-preview-error");
      if (existing) existing.remove();
    },
  });

  const fav = isItemFavorite({ type: "LIVE", id: ch.streamId });
  panel.replaceChildren(
    stage,
    el("div", { class: "live-preview-footer" }, [
      el("div", {}, [
        el("h3", { style: "margin:0;", text: ch.name }),
        el("p", { style: "margin:4px 0 0; font-size:0.82rem; color:#A0A0B0;", text: `Canal ${ch.num} • Transmissão ao vivo` }),
      ]),
      el("div", { style: "display:flex; gap:10px;" }, [
        el("button", {
          type: "button",
          class: "btn btn-outline-sm",
          "data-focusable": "true",
          text: fav ? "Favorito ★" : "Favoritar ☆",
          onClick: () => {
            toggleFavorite({ type: "LIVE", id: ch.streamId, title: ch.name, imageUrl: ch.streamIcon, streamUrl: ch.streamUrl });
            renderLivePreviewPanel();
          },
        }),
        el("button", {
          type: "button",
          class: "btn btn-primary",
          "data-focusable": "true",
          text: "Tela Cheia",
          onClick: () => {
            if (state.hlsPreview) { destroyHls(state.hlsPreview); state.hlsPreview = null; }
            openPlayer({ title: ch.name, subtitle: `Canal ${ch.num} • AO VIVO`, url: ch.streamUrl, isLive: true });
          },
        }),
      ]),
    ]),
    state.activeLiveEpg.length
      ? el("div", { class: "epg-list" }, state.activeLiveEpg.map((p) =>
          el("div", { class: "epg-item" }, [el("span", { class: "epg-time", text: `${p.start} - ${p.end}` }), document.createTextNode(p.title)])
        ))
      : null
  );
}

// =====================================================================
// TAB: FILMES & SÉRIES
// =====================================================================
function renderGridTab(vp, config) {
  const wrap = el("div", { class: "tab-padded" });
  wrap.appendChild(el("div", { class: "page-header" }, [
    el("div", {}, [
      el("h1", { class: "page-title", text: config.title }),
      el("p", { class: "page-subtitle", text: `${config.items.length} títulos` }),
    ]),
  ]));

  const chips = el("div", { class: "chips-row" });
  const cats = [{ categoryId: "ALL", categoryName: "Todas" }, ...config.categories];
  for (const cat of cats) {
    chips.appendChild(el("button", {
      type: "button",
      class: `chip ${config.selectedCat === cat.categoryId ? "active" : ""}`,
      "data-focusable": "true",
      text: cat.categoryName,
      onClick: () => {
        if (isAdultCategory(cat.categoryName)) {
          requestAdultPin(() => config.onSelectCat(cat.categoryId));
        } else {
          config.onSelectCat(cat.categoryId);
        }
      },
    }));
  }
  wrap.appendChild(chips);

  const filtered = config.items.filter((it) => config.selectedCat === "ALL" || it.categoryId === config.selectedCat);
  if (!filtered.length) {
    wrap.appendChild(el("div", { class: "empty-state", text: "Nenhum título encontrado nesta categoria." }));
  } else {
    const grid = el("div", { class: "catalog-grid" });
    filtered.slice(0, 120).forEach((item) => grid.appendChild(buildMediaCard(item)));
    wrap.appendChild(grid);
  }
  vp.replaceChildren(wrap);
}

function renderMoviesTab(vp) {
  const bucket = getAccountBucket();
  renderGridTab(vp, {
    title: "Filmes",
    items: state.movies,
    categories: state.vodCategories,
    selectedCat: bucket.selectedVodCat,
    onSelectCat: (id) => { bucket.selectedVodCat = id; persistState(); renderMoviesTab(vp); },
  });
}

function renderSeriesTab(vp) {
  const bucket = getAccountBucket();
  renderGridTab(vp, {
    title: "Séries",
    items: state.series,
    categories: state.seriesCategories,
    selectedCat: bucket.selectedSeriesCat,
    onSelectCat: (id) => { bucket.selectedSeriesCat = id; persistState(); renderSeriesTab(vp); },
  });
}

// =====================================================================
// TAB: FUTEBOL (Filtrado pelos canais e ligas ativos do DNS)
// =====================================================================
function renderFootballTab(vp) {
  const annotatedAll = annotateMatchesWithDnsChannels(state.footballMatches);
  const byPeriod = annotatedAll.filter((m) => {
    if (state.footballSubTab === "LIVE") return m.status === "LIVE";
    if (state.footballSubTab === "TODAY") return m.isToday || m.status === "LIVE";
    return m.isTomorrow;
  });
  const hasLiveDns = state.liveStreams.length > 0;
  const availableInPeriod = byPeriod.filter((m) => m.isAvailableInDns);
  const dnsFiltered =
    hasLiveDns && state.footballOnlyAvailableInDns ? availableInPeriod : byPeriod;

  // Ligas dinamicamente disponíveis para o filtro atual do DNS
  const leagueSet = Array.from(new Set(dnsFiltered.map((m) => m.leagueName))).sort();
  if (state.footballSelectedLeague !== "ALL" && !leagueSet.includes(state.footballSelectedLeague)) {
    state.footballSelectedLeague = "ALL";
  }
  const finalMatches = dnsFiltered.filter(
    (m) => state.footballSelectedLeague === "ALL" || m.leagueName === state.footballSelectedLeague
  );

  const wrap = el("div", { class: "tab-padded" });
  wrap.appendChild(el("div", { class: "page-header" }, [
    el("div", {}, [
      el("h1", { class: "page-title", text: "Futebol ao Vivo" }),
      el("p", {
        class: "page-subtitle",
        text: hasLiveDns
          ? `Filtrando conforme canais ativos do DNS (${state.liveStreams.length} canais carregados) • Fuso de Brasília`
          : "Horários no fuso de Brasília • Clique no jogo para ver canais",
      }),
    ]),
    el("button", { type: "button", class: "btn btn-outline-sm", "data-focusable": "true", onClick: fetchFootballSchedule }, [svgIcon("refresh", 16), el("span", { text: "Atualizar" })]),
  ]));

  const filtersBar = el("div", { class: "football-filters-bar" });

  // Sub-abas de período + toggle de disponibilidade no DNS
  const dnsRow = el("div", { class: "football-dns-row" });
  const subtabs = el("div", { class: "football-subtabs" });
  [
    { id: "LIVE", label: "Ao Vivo Agora" },
    { id: "TODAY", label: "Jogos de Hoje" },
    { id: "TOMORROW", label: "Amanhã" },
  ].forEach((st) => {
    subtabs.appendChild(el("button", {
      type: "button",
      class: `chip ${state.footballSubTab === st.id ? "active" : ""}`,
      "data-focusable": "true",
      text: st.label,
      onClick: () => { state.footballSubTab = st.id; renderFootballTab(vp); },
    }));
  });
  dnsRow.appendChild(subtabs);

  if (hasLiveDns) {
    const dnsToggle = el("div", { class: "football-subtabs" });
    dnsToggle.appendChild(el("button", {
      type: "button",
      class: `chip ${state.footballOnlyAvailableInDns ? "active" : ""}`,
      "data-focusable": "true",
      text: `Disponíveis no DNS (${availableInPeriod.length})`,
      onClick: () => {
        state.footballOnlyAvailableInDns = true;
        persistState();
        renderFootballTab(vp);
      },
    }));
    dnsToggle.appendChild(el("button", {
      type: "button",
      class: `chip ${!state.footballOnlyAvailableInDns ? "active" : ""}`,
      "data-focusable": "true",
      text: `Todos os jogos (${byPeriod.length})`,
      onClick: () => {
        state.footballOnlyAvailableInDns = false;
        persistState();
        renderFootballTab(vp);
      },
    }));
    dnsRow.appendChild(dnsToggle);
  }
  filtersBar.appendChild(dnsRow);

  // Chips de ligas ativas
  if (leagueSet.length > 0) {
    const leagueChips = el("div", { class: "chips-row" });
    leagueChips.appendChild(el("button", {
      type: "button",
      class: `chip ${state.footballSelectedLeague === "ALL" ? "active" : ""}`,
      "data-focusable": "true",
      text: `Todas as ligas (${dnsFiltered.length})`,
      onClick: () => { state.footballSelectedLeague = "ALL"; renderFootballTab(vp); },
    }));
    for (const lgName of leagueSet) {
      const count = dnsFiltered.filter((m) => m.leagueName === lgName).length;
      leagueChips.appendChild(el("button", {
        type: "button",
        class: `chip ${state.footballSelectedLeague === lgName ? "active" : ""}`,
        "data-focusable": "true",
        text: `${lgName} (${count})`,
        onClick: () => { state.footballSelectedLeague = lgName; renderFootballTab(vp); },
      }));
    }
    filtersBar.appendChild(leagueChips);
  }
  wrap.appendChild(filtersBar);

  if (state.footballLoading && !state.footballMatches.length) {
    wrap.appendChild(el("div", { class: "empty-state", text: "Carregando agenda de jogos..." }));
    vp.replaceChildren(wrap);
    return;
  }

  if (!finalMatches.length) {
    const emptyMsg =
      hasLiveDns && state.footballOnlyAvailableInDns && byPeriod.length > 0
        ? "Nenhum jogo deste período possui emissora correspondente aos canais ativos do seu DNS. Alterne para \"Todos os jogos\" para visualizar a agenda completa."
        : state.footballError || "Nenhum jogo encontrado para este filtro.";
    wrap.appendChild(el("div", { class: "empty-state", text: emptyMsg }));
  } else {
    const grid = el("div", { class: "matches-grid" });
    for (const m of finalMatches) {
      grid.appendChild(
        el("button", { type: "button", class: "match-card", "data-focusable": "true", onClick: () => openMatchChannelsModal(m) }, [
          el("div", { class: "match-header" }, [
            el("span", { class: "match-league" }, [m.leagueLogoUrl ? el("img", { src: m.leagueLogoUrl, alt: "" }) : null, document.createTextNode(m.leagueName)]),
            m.status === "LIVE"
              ? el("span", { class: "match-status-live" }, [el("span", { class: "live-dot" }), document.createTextNode(m.clock)])
              : el("span", { text: m.clock }),
          ]),
          el("div", { class: "match-teams" }, [
            el("div", { class: "match-team" }, [m.homeLogo ? el("img", { src: m.homeLogo, alt: m.homeName }) : null, el("span", { class: "match-team-name", text: m.homeName })]),
            el("span", { class: "match-score", text: m.status === "UPCOMING" ? m.timeStr : `${m.homeScore} × ${m.awayScore}` }),
            el("div", { class: "match-team" }, [m.awayLogo ? el("img", { src: m.awayLogo, alt: m.awayName }) : null, el("span", { class: "match-team-name", text: m.awayName })]),
          ]),
          el("div", { class: "match-broadcasters" }, [
            el("span", { text: `Onde assistir: ${m.broadcasters.join(" • ")}` }),
            el("span", {
              class: `match-dns-badge ${m.isAvailableInDns ? "available" : "unavailable"}`,
              text: m.isAvailableInDns
                ? `${m.matchedChannels.length} canal(is) no DNS`
                : "Sem canal no DNS",
            }),
          ]),
        ])
      );
    }
    wrap.appendChild(grid);
  }
  vp.replaceChildren(wrap);
}

function openMatchChannelsModal(match) {
  const enriched = match.matchedChannels ? match : annotateMatchesWithDnsChannels([match])[0];
  const groups = new Map();
  for (const item of enriched.matchedChannels || []) {
    if (!groups.has(item.broadcaster)) groups.set(item.broadcaster, []);
    groups.get(item.broadcaster).push(item.channel);
  }

  const nodes = [
    el("p", { style: "margin:0;", text: `Transmissão prevista: ${(match.broadcasters || []).join(", ")}` }),
  ];

  if (groups.size > 0) {
    for (const [broadcaster, channels] of groups.entries()) {
      nodes.push(el("div", { class: "broadcaster-group-title", text: `${broadcaster} (${channels.length})` }));
      for (const ch of channels.slice(0, 8)) {
        nodes.push(
          el("button", {
            type: "button",
            class: "btn btn-secondary btn-block",
            style: "justify-content:space-between;",
            "data-focusable": "true",
            onClick: () => {
              closeModal();
              openPlayer({
                title: ch.name,
                subtitle: `${match.homeName} × ${match.awayName} • ${broadcaster}`,
                url: ch.streamUrl,
                isLive: true,
              });
            },
          }, [el("span", { text: ch.name }), svgIcon("play", 16)])
        );
      }
    }
  } else {
    nodes.push(
      el("p", {
        style: "color:#A0A0B0; margin:8px 0 0;",
        text: "Nenhum canal correspondente a esta transmissão foi encontrado na lista ativa do seu DNS.",
      })
    );
  }
  openModal(`${match.homeName} × ${match.awayName}`, nodes);
}

// =====================================================================
// TAB: CONTA & CONFIGURAÇÕES
// =====================================================================
function renderAccountTab(vp) {
  const creds = state.credentials || {};
  const info = state.accountInfo || {};
  const expText = info.expDate ? new Date(info.expDate * 1000).toLocaleDateString("pt-BR") : "Acesso liberado";
  const cwCount = getContinueWatchingList().length;
  const accountKey = getCurrentAccountKey(creds);
  const usingDnsProxy = !creds.isDemo && isHttpsPageHttpUrl(normalizeRocketDnsUrl(creds.dns));
  const fbCfg = getActiveFirebaseConfig();

  const wrap = el("div", { class: "tab-padded" });
  wrap.appendChild(el("h1", { class: "page-title", text: "Conta e Configurações" }));

  wrap.appendChild(
    el("div", { class: "status-card" }, [
      el("div", {}, [
        el("span", { class: "status-badge", text: `● ${info.status || "Ativa"}` }),
        el("h2", { style: "margin:10px 0 4px;", text: creds.usuario || "Usuário" }),
        el("p", { style: "margin:0; color:#A0A0B0; font-size:0.88rem;", text: `Validade: ${expText} • Conexões: ${info.activeConnections || 1}/${info.maxConnections || 1}` }),
        el("p", { style: "margin:4px 0 0; color:#64748B; font-size:0.78rem;", text: `DNS isolado: ${creds.dns || "-"} • ID: ${accountKey}` }),
        usingDnsProxy
          ? el("p", {
              style: "margin:6px 0 0; color:#93C5FD; font-size:0.78rem;",
              text: "Proxy HTTPS ativo para consultas de DNS/API. Streams de vídeo contínuos (.m3u8/.mp4/ao vivo) não passam pelo proxy e exigem DNS HTTPS ou player externo.",
            })
          : null,
      ]),
      el("button", {
        type: "button",
        class: "btn btn-outline-sm",
        "data-focusable": "true",
        onClick: () => loadCatalog(state.credentials),
      }, [svgIcon("refresh", 16), el("span", { text: "Atualizar Catálogo" })]),
    ])
  );

  const settingsRow = (iconName, title, sub, onClick, danger = false) =>
    el("button", { type: "button", class: "settings-row", "data-focusable": "true", onClick }, [
      el("div", { class: `settings-row-icon ${danger ? "danger" : ""}` }, [svgIcon(iconName, 20)]),
      el("div", { class: "settings-row-text" }, [
        el("div", { class: `settings-row-title ${danger ? "danger" : ""}`, text: title }),
        el("div", { class: "settings-row-sub", text: sub }),
      ]),
      svgIcon("chevronRight", 18),
    ]);

  wrap.appendChild(el("div", { class: "settings-group" }, [
    el("h3", { class: "settings-group-title", text: "LISTA" }),
    el("div", { class: "settings-card" }, [
      settingsRow("list", "Minhas listas", `${state.savedLists.length} lista(s) salva(s) (dados isolados por conta/DNS)`, openMyListsModal),
      settingsRow("logout", "Sair desta lista", `Conectado como ${creds.usuario || ""}`, confirmLogout, true),
    ]),
  ]));

  wrap.appendChild(el("div", { class: "settings-group" }, [
    el("h3", { class: "settings-group-title", text: "ASSISTIR" }),
    el("div", { class: "settings-card" }, [
      settingsRow("tune", "Player e buffer", `HTML5 / HLS.js • Buffer ${BUFFER_MODES[state.bufferMode].short}`, openBufferModal),
      settingsRow("history", "Limpar histórico", cwCount ? `${cwCount} item(ns) neste perfil` : "Nenhum título em Continuar Assistindo", () => {
        const bucket = getAccountBucket();
        const pid = state.activeProfileId || "default";
        bucket.watchProgress[pid] = {};
        persistState();
        showToast("Histórico limpo para este perfil!");
        renderAccountTab(vp);
      }),
      settingsRow("lock", "PIN Adulto (+18)", state.unlockedAdult ? "Desbloqueado nesta sessão" : "Protegido por PIN", openChangePinModal),
      settingsRow("tv", "Modo de tela", `Modo atual: ${SCREEN_MODES[state.screenMode].label}`, openScreenModeModal),
    ]),
  ]));

  wrap.appendChild(el("div", { class: "settings-group" }, [
    el("h3", { class: "settings-group-title", text: "SISTEMA & FIREBASE" }),
    el("div", { class: "settings-card" }, [
      settingsRow("list", "Configuração Firebase (firebaseConfig)", `Projeto: ${fbCfg.projectId || "não definido"} • DB: ${fbCfg.databaseId || "(default)"}`, openFirebaseConfigModal),
      settingsRow("info", "Informações técnicas", state.lastTechInfo ? `${state.lastTechInfo.title} • ${state.lastTechInfo.resolution} • ${state.lastTechInfo.engine}` : "Nenhuma reprodução registrada ainda", () => {
        openModal("Informações Técnicas", el("p", { style: "margin:0; white-space:pre-wrap; font-family:monospace; font-size:0.82rem;", text: state.lastTechInfo ? JSON.stringify(state.lastTechInfo, null, 2) : "Reproduza um vídeo para capturar resolução, motor e buffer." }));
      }),
    ]),
  ]));

  vp.replaceChildren(wrap);
}

function openFirebaseConfigModal() {
  const current = getActiveFirebaseConfig();
  const textarea = el("textarea", {
    class: "config-textarea",
    "data-focusable": "true",
    spellcheck: "false",
    "aria-label": "Objeto JSON firebaseConfig",
  });
  textarea.value = JSON.stringify(current, null, 2);
  const errEl = el("p", { style: "margin:0; color:#FF4D4D; font-size:0.84rem;" });

  openModal(
    "Configuração Firebase (firebaseConfig)",
    [
      el("p", {
        style: "margin:0; font-size:0.86rem;",
        text: "Edite o objeto JSON do Firebase Web SDK abaixo (apiKey e projectId são obrigatórios). As alterações são salvas localmente neste navegador.",
      }),
      textarea,
      errEl,
    ],
    [
      el("button", {
        type: "button",
        class: "btn btn-outline-sm",
        "data-focusable": "true",
        text: "Restaurar Padrão",
        onClick: () => {
          resetCustomFirebaseConfig();
          closeModal();
          showToast("firebaseConfig restaurado para o padrão.");
          if (state.selectedTab === "ACCOUNT") renderAccountTab(document.getElementById("tab-viewport"));
        },
      }),
      el("button", { type: "button", class: "btn btn-secondary", "data-focusable": "true", text: "Cancelar", onClick: closeModal }),
      el("button", {
        type: "button",
        class: "btn btn-primary",
        "data-focusable": "true",
        text: "Salvar Config",
        onClick: () => {
          try {
            const parsed = JSON.parse(textarea.value);
            saveCustomFirebaseConfig(parsed);
            closeModal();
            showToast("firebaseConfig atualizado com sucesso!");
            if (state.selectedTab === "ACCOUNT") renderAccountTab(document.getElementById("tab-viewport"));
          } catch (err) {
            errEl.textContent = err?.message || "JSON inválido. Verifique a formatação.";
          }
        },
      }),
    ]
  );
}

function openMyListsModal() {
  const activeKey = getCurrentAccountKey();
  const buttons = state.savedLists.map((l) => {
    const key = getCurrentAccountKey(l);
    const isCurrent = key === activeKey;
    return el("button", {
      type: "button",
      class: `btn ${isCurrent ? "btn-primary" : "btn-secondary"} btn-block`,
      style: "justify-content:space-between;",
      "data-focusable": "true",
      onClick: () => {
        closeModal();
        const nextCreds = { accessCode: l.accessCode || "", dns: l.dns, usuario: l.usuario, senha: l.senha, isDemo: Boolean(l.isDemo) };
        switchAccountRuntimeContext();
        state.credentials = nextCreds;
        persistState();
        showToast(`Lista "${l.usuario}" ativada (dados isolados).`);
        routeAfterAuth();
      },
    }, [
      el("span", { text: `${l.usuario} ${l.isDemo ? "(Demo)" : `• ${l.dns}`}` }),
      el("span", { style: isCurrent ? "font-size:0.8rem;" : "color:#4285F4; font-size:0.8rem;", text: isCurrent ? "Ativa" : "Ativar" }),
    ]);
  });
  openModal("Minhas Listas", buttons.length ? buttons : el("p", { text: "Nenhuma lista salva." }), [
    el("button", { type: "button", class: "btn btn-secondary", "data-focusable": "true", text: "Fechar", onClick: closeModal }),
    el("button", {
      type: "button",
      class: "btn btn-primary",
      "data-focusable": "true",
      text: "Adicionar Lista",
      onClick: () => {
        closeModal();
        switchAccountRuntimeContext();
        state.credentials = null;
        persistState();
        showScreen("screen-login");
      },
    }),
  ]);
}

function openBufferModal() {
  openModal(
    "Modo de Buffer (HLS.js)",
    Object.values(BUFFER_MODES).map((bm) =>
      el("button", {
        type: "button",
        class: `btn ${state.bufferMode === bm.id ? "btn-primary" : "btn-secondary"} btn-block`,
        "data-focusable": "true",
        text: bm.label,
        onClick: () => { state.bufferMode = bm.id; persistState(); closeModal(); renderAccountTab(document.getElementById("tab-viewport")); showToast(`Buffer definido para ${bm.short}.`); },
      })
    )
  );
}

function openScreenModeModal() {
  openModal(
    "Modo de Tela",
    Object.values(SCREEN_MODES).map((sm) =>
      el("button", {
        type: "button",
        class: `btn ${state.screenMode === sm.id ? "btn-primary" : "btn-secondary"} btn-block`,
        "data-focusable": "true",
        text: sm.label,
        onClick: () => { state.screenMode = sm.id; applyScreenMode(); persistState(); closeModal(); renderAccountTab(document.getElementById("tab-viewport")); },
      })
    )
  );
}

function openChangePinModal() {
  const input = el("input", { type: "password", maxlength: "6", class: "text-input text-input-plain", "data-focusable": "true", placeholder: "Novo PIN (4 a 6 dígitos)" });
  openModal(
    "Alterar PIN Adulto (+18)",
    [el("p", { style: "margin:0;", text: "Informe um novo PIN numérico para proteger categorias +18 desta conta." }), input],
    [
      el("button", { type: "button", class: "btn btn-secondary", "data-focusable": "true", text: "Cancelar", onClick: closeModal }),
      el("button", {
        type: "button",
        class: "btn btn-primary",
        "data-focusable": "true",
        text: "Salvar PIN",
        onClick: () => {
          if (input.value.trim().length >= 4) {
            getAccountBucket().adultPin = input.value.trim();
            state.unlockedAdult = false;
            persistState();
            closeModal();
            showToast("PIN atualizado para esta conta!");
          }
        },
      }),
    ]
  );
}

function confirmLogout() {
  openModal(
    "Sair desta lista?",
    el("p", { style: "margin:0;", text: "Você voltará para a tela de login. Os perfis, favoritos e histórico desta conta permanecem isolados e salvos neste navegador." }),
    [
      el("button", { type: "button", class: "btn btn-secondary", "data-focusable": "true", text: "Cancelar", onClick: closeModal }),
      el("button", {
        type: "button",
        class: "btn btn-danger",
        "data-focusable": "true",
        text: "Sair",
        onClick: () => {
          closeModal();
          switchAccountRuntimeContext();
          state.credentials = null;
          persistState();
          showScreen("screen-login");
        },
      }),
    ]
  );
}

// =====================================================================
// SEARCH & FAVORITES
// =====================================================================
function renderSearchTab(vp) {
  const wrap = el("div", { class: "tab-padded" });
  const resultsEl = el("div", { id: "search-results-grid", class: "catalog-grid" });
  const input = el("input", {
    type: "search",
    class: "text-input text-input-plain",
    style: "max-width:520px;",
    "data-focusable": "true",
    placeholder: "Buscar filmes, séries ou canais...",
    value: state.searchQuery,
    onInput: (e) => { state.searchQuery = e.target.value; populateSearchResults(resultsEl); },
  });
  wrap.appendChild(el("h1", { class: "page-title", text: "Buscar" }));
  wrap.appendChild(input);
  wrap.appendChild(resultsEl);
  vp.replaceChildren(wrap);
  populateSearchResults(resultsEl);
}

function populateSearchResults(container) {
  const q = state.searchQuery.trim().toLowerCase();
  container.replaceChildren();
  if (!q) {
    container.appendChild(el("p", { style: "color:#A0A0B0;", text: "Digite um título para pesquisar em todo o catálogo." }));
    return;
  }
  const matches = [
    ...state.movies.filter((m) => m.title.toLowerCase().includes(q)),
    ...state.series.filter((s) => s.title.toLowerCase().includes(q)),
  ].slice(0, 60);
  if (!matches.length) container.appendChild(el("p", { style: "color:#A0A0B0;", text: "Nenhum resultado encontrado." }));
  else matches.forEach((it) => container.appendChild(buildMediaCard(it)));
}

function renderFavoritesTab(vp) {
  const wrap = el("div", { class: "tab-padded" });
  wrap.appendChild(el("h1", { class: "page-title", text: "Meus Favoritos" }));
  const favSet = getProfileFavSet();
  const chips = el("div", { class: "chips-row" });
  [
    { id: "ALL", label: "Todos" },
    { id: "MOVIE", label: "Filmes" },
    { id: "SERIES", label: "Séries" },
    { id: "LIVE", label: "Canais ao Vivo" },
  ].forEach((t) => chips.appendChild(el("button", {
    type: "button",
    class: `chip ${state.favoritesFilter === t.id ? "active" : ""}`,
    "data-focusable": "true",
    text: t.label,
    onClick: () => { state.favoritesFilter = t.id; renderFavoritesTab(vp); },
  })));
  wrap.appendChild(chips);

  const items = [
    ...state.movies.filter((m) => favSet.has(itemFavKey(m))),
    ...state.series.filter((s) => favSet.has(itemFavKey(s))),
    ...state.liveStreams.filter((c) => favSet.has(`LIVE_${c.streamId}`)).map((c) => ({
      id: c.streamId, title: c.name, type: "LIVE", imageUrl: c.streamIcon, streamUrl: c.streamUrl,
    })),
  ].filter((it) => state.favoritesFilter === "ALL" || it.type === state.favoritesFilter);

  if (!items.length) {
    wrap.appendChild(el("div", { class: "empty-state", text: "Você ainda não favoritou nenhum título." }));
  } else {
    const grid = el("div", { class: "catalog-grid" });
    items.forEach((it) => {
      if (it.type === "LIVE") {
        grid.appendChild(el("button", {
          type: "button", class: "channel-card", "data-focusable": "true",
          onClick: () => openPlayer({ title: it.title, subtitle: "Canal ao Vivo", url: it.streamUrl, isLive: true }),
        }, [el("div", { class: "channel-name", text: it.title }), svgIcon("play", 18)]));
      } else {
        grid.appendChild(buildMediaCard(it));
      }
    });
    wrap.appendChild(grid);
  }
  vp.replaceChildren(wrap);
}

// =====================================================================
// DETAILS OVERLAY (Movies & Series with Seasons/Episodes)
// =====================================================================
async function openDetails(card) {
  state.lastFocusedEl = document.activeElement;
  state.detailState = { card, detail: card, selectedSeason: 1 };
  const overlay = document.getElementById("overlay-details");
  overlay.classList.remove("hidden");
  renderDetailsOverlay();

  if (card.type === "SERIES" && !state.credentials.isDemo && !card.seasons) {
    try {
      const info = await xtreamGet(state.credentials, "get_series_info", { series_id: card.id });
      const seasons = [];
      const epsObj = info?.episodes || {};
      for (const [sKey, arr] of Object.entries(epsObj)) {
        const sNum = Number(sKey) || 1;
        const episodes = (Array.isArray(arr) ? arr : []).map((ep, i) => ({
          id: String(ep.id || ep.stream_id || `${sNum}_${i}`),
          episodeNum: Number(ep.episode_num || i + 1),
          title: String(ep.title || `Episódio ${i + 1}`),
          duration: String(ep?.info?.duration || ""),
          plot: String(ep?.info?.plot || ""),
          seasonNumber: sNum,
          streamUrl: buildStreamPlayUrl(state.credentials, "SERIES", ep.id || ep.stream_id, ep.container_extension || "mp4"),
        }));
        seasons.push({ seasonNumber: sNum, name: `Temporada ${sNum}`, episodes });
      }
      card.seasons = seasons.sort((a, b) => a.seasonNumber - b.seasonNumber);
      if (info?.info?.plot) card.plot = String(info.info.plot);
      if (state.detailState?.card?.id === card.id) {
        state.detailState.selectedSeason = card.seasons[0]?.seasonNumber || 1;
        renderDetailsOverlay();
      }
    } catch (err) {
      if (err && err.usedProxy && err.message) {
        showToast(err.message, 5000);
      }
    }
  }
  setTimeout(() => focusFirstInActiveLayer(), 40);
}

function closeDetails() {
  state.detailState = null;
  document.getElementById("overlay-details").classList.add("hidden");
  if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === "function" && document.body.contains(state.lastFocusedEl)) {
    state.lastFocusedEl.focus();
  }
}

function renderDetailsOverlay() {
  const ds = state.detailState;
  if (!ds) return;
  const item = ds.card;
  const fav = isItemFavorite(item);
  const cont = document.getElementById("details-container");

  const nodes = [
    el("div", { class: "details-hero" }, [
      item.backdropUrl || item.imageUrl ? el("img", { src: item.backdropUrl || item.imageUrl, alt: "", class: "details-hero-bg", onError: (e) => e.target.remove() }) : null,
      el("div", { class: "details-hero-scrim" }),
      el("button", { type: "button", class: "icon-btn details-back-btn", "data-focusable": "true", "aria-label": "Voltar", onClick: closeDetails }, [svgIcon("back", 22)]),
      el("div", { class: "details-body" }, [
        item.imageUrl ? el("img", { src: item.imageUrl, alt: item.title, class: "details-poster", onError: (e) => e.target.remove() }) : null,
        el("div", { class: "details-info" }, [
          el("div", { class: "hero-badges" }, [
            el("span", { class: "badge-type", text: item.type === "SERIES" ? "Série" : "Filme" }),
            item.year ? el("span", { class: "badge-rank", style: "background:#1E1E2A;", text: item.year }) : null,
            item.ageRating ? el("span", { class: `age-pill age-${item.ageRating}`, text: item.ageRating }) : null,
            item.rating ? el("span", { style: "color:#FBBF24; font-weight:800;", text: `★ ${item.rating}` }) : null,
          ]),
          el("h1", { class: "details-title", text: item.title }),
          el("p", { class: "details-plot", text: item.plot || "Sinopse disponível ao iniciar a reprodução." }),
          el("div", { class: "hero-actions" }, [
            el("button", { type: "button", class: "btn btn-primary", "data-focusable": "true", onClick: () => playItemDirect(item) }, [svgIcon("play", 18), el("span", { text: "Assistir Agora" })]),
            el("button", {
              type: "button", class: "btn btn-secondary", "data-focusable": "true",
              onClick: () => { toggleFavorite(item); renderDetailsOverlay(); },
            }, [svgIcon(fav ? "heartFill" : "heart", 18), el("span", { text: fav ? "Favorito" : "Favoritar" })]),
          ]),
        ]),
      ]),
    ]),
  ];

  if (item.type === "SERIES") {
    const seasons = item.seasons || [];
    const epSec = el("section", { class: "episodes-section" });
    if (!seasons.length) {
      epSec.appendChild(el("p", { style: "color:#A0A0B0;", text: "Carregando temporadas e episódios..." }));
    } else {
      const chips = el("div", { class: "chips-row" });
      for (const s of seasons) {
        chips.appendChild(el("button", {
          type: "button",
          class: `chip ${ds.selectedSeason === s.seasonNumber ? "active" : ""}`,
          "data-focusable": "true",
          text: s.name,
          onClick: () => { ds.selectedSeason = s.seasonNumber; renderDetailsOverlay(); },
        }));
      }
      epSec.appendChild(chips);
      const currentSeason = seasons.find((s) => s.seasonNumber === ds.selectedSeason) || seasons[0];
      const epGrid = el("div", { class: "episodes-grid" });
      currentSeason.episodes.forEach((ep, idx) => {
        epGrid.appendChild(el("button", {
          type: "button",
          class: "episode-card",
          "data-focusable": "true",
          onClick: () => openPlayer({
            title: `${item.title} — ${ep.title}`,
            subtitle: currentSeason.name,
            url: ep.streamUrl,
            isLive: false,
            mediaKey: `SERIES_${item.id}_EP_${ep.id}`,
            posterUrl: item.imageUrl,
            episodeList: currentSeason.episodes.map((e2) => ({ ...e2, seriesTitle: item.title, posterUrl: item.imageUrl, seasonName: currentSeason.name, seriesId: item.id })),
            epIndex: idx,
          }),
        }, [
          el("div", { style: "display:flex; justify-content:space-between; align-items:center;" }, [
            el("span", { class: "episode-card-title", text: ep.title }),
            el("span", { style: "font-size:0.75rem; color:#4285F4; font-weight:700;", text: ep.duration || "▶" }),
          ]),
          ep.plot ? el("span", { class: "episode-card-plot", text: ep.plot }) : null,
        ]));
      });
      epSec.appendChild(epGrid);
    }
    nodes.push(epSec);
  }
  cont.replaceChildren(...nodes);
}

function playItemDirect(item) {
  if (item.type === "SERIES") {
    const firstEp = item.seasons?.[0]?.episodes?.[0];
    if (firstEp) {
      openPlayer({
        title: `${item.title} — ${firstEp.title}`,
        subtitle: item.seasons[0].name,
        url: firstEp.streamUrl,
        isLive: false,
        mediaKey: `SERIES_${item.id}_EP_${firstEp.id}`,
        posterUrl: item.imageUrl,
        episodeList: item.seasons[0].episodes.map((e) => ({ ...e, seriesTitle: item.title, posterUrl: item.imageUrl, seasonName: item.seasons[0].name, seriesId: item.id })),
        epIndex: 0,
      });
      return;
    }
    openDetails(item);
    return;
  }
  openPlayer({
    title: item.title,
    subtitle: `${item.year || ""} ${item.categoryName ? "• " + item.categoryName : ""}`.trim(),
    url: item.streamUrl,
    isLive: item.type === "LIVE",
    mediaKey: `MOVIE_${item.id}`,
    posterUrl: item.imageUrl,
  });
}

// =====================================================================
// HTML5 / HLS.JS WEB VIDEO PLAYER (with native <video> fallback & CORS alerts)
// =====================================================================
function destroyHls(instance) {
  try { if (instance) instance.destroy(); } catch (_) {}
}

function classifyPlaybackError(rawUrl, hlsData, videoError) {
  const url = safeUrl(rawUrl);
  const isMixedContent =
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    /^http:\/\//i.test(url);

  if (isMixedContent) {
    const isVideoStream = isContinuousStreamUrl(url);
    return {
      title: isVideoStream
        ? "Stream de vídeo contínuo HTTP bloqueado (HTTPS → HTTP)"
        : "Bloqueio HTTPS → HTTP (Mixed Content)",
      message: isVideoStream
        ? "O proxy HTTPS (rocket-dns-proxy) é exclusivo para consultas de DNS/API e não retransmite streams de vídeo contínuos (.m3u8/.mp4/ao vivo). Em páginas HTTPS, o navegador bloqueia URLs HTTP por segurança (Mixed Content). Use um DNS com HTTPS ou abra o stream em um player externo."
        : "Esta página está em HTTPS, mas a URL usa HTTP. O navegador bloqueia o carregamento por segurança (Mixed Content). Use um DNS com HTTPS ou abra o endereço externamente.",
      isNetworkOrCors: true,
    };
  }

  if (hlsData) {
    const code = hlsData.response?.code;
    const details = String(hlsData.details || "");
    if (hlsData.type === "networkError" || details.includes("manifestLoad") || details.includes("levelLoad") || details.includes("fragLoad")) {
      const codeHint = code ? ` (HTTP ${code})` : "";
      return {
        title: `Erro de rede ou CORS${codeHint}`,
        message:
          code === 403 || code === 401
            ? "O servidor recusou a autorização da transmissão. Verifique credenciais, conexões simultâneas ou bloqueio de IP."
            : code === 404
            ? "O endereço .m3u8 não foi encontrado no servidor."
            : "Não foi possível baixar o stream .m3u8. O servidor pode estar offline ou sem cabeçalho CORS (Access-Control-Allow-Origin) para navegadores.",
        isNetworkOrCors: true,
      };
    }
    if (hlsData.type === "mediaError") {
      return {
        title: "Erro de decodificação de mídia",
        message: "O navegador encontrou um erro ao decodificar este stream HLS. Tente alternar para o player <video> nativo.",
        isNetworkOrCors: false,
      };
    }
  }

  if (videoError) {
    if (videoError.code === 2) {
      return {
        title: "Erro de rede / CORS",
        message: "A conexão foi interrompida ou bloqueada por CORS ao reproduzir o vídeo.",
        isNetworkOrCors: true,
      };
    }
    if (videoError.code === 3 || videoError.code === 4) {
      return {
        title: "Formato ou codec não suportado",
        message:
          "Este navegador não conseguiu reproduzir o formato/codec diretamente (ou o servidor bloqueou via CORS). Tente abrir a URL externa.",
        isNetworkOrCors: false,
      };
    }
  }

  return {
    title: "Falha ao reproduzir stream",
    message: "Erro de rede, CORS ou formato incompatível no navegador.",
    isNetworkOrCors: true,
  };
}

function attachStreamToVideo(video, rawUrl, optsOrIsLive = {}, maybeOnError = null) {
  const opts =
    typeof optsOrIsLive === "object" && optsOrIsLive !== null
      ? optsOrIsLive
      : { isLive: Boolean(optsOrIsLive), onError: maybeOnError };
  const { isLive = false, forceNative = false, onEngineChange, onError, onReady } = opts;
  const url = safeUrl(rawUrl);
  if (!url) {
    if (onError) onError({ title: "URL inválida", message: "Endereço de transmissão inválido ou inseguro." });
    return null;
  }

  const isM3u8 = /\.m3u8(\?|$)/i.test(url) || isLive;
  const canPlayNativeHls = Boolean(video.canPlayType("application/vnd.apple.mpegurl"));

  // Detecção proativa de Mixed Content (HTTPS -> HTTP)
  if (typeof window !== "undefined" && window.location.protocol === "https:" && /^http:\/\//i.test(url)) {
    if (onError) onError(classifyPlaybackError(url, null, null));
    return null;
  }

  const attachNative = (reasonLabel = "HTML5 Nativo") => {
    if (onEngineChange) onEngineChange(isM3u8 ? `${reasonLabel} (HLS)` : "HTML5 Nativo");
    video.src = url;
    video.load();
    video.play().catch(() => {});
  };

  if (!forceNative && isM3u8 && window.Hls && window.Hls.isSupported()) {
    const bm = BUFFER_MODES[state.bufferMode] || BUFFER_MODES.NORMAL;
    const hls = new window.Hls({
      maxBufferLength: bm.maxBufferLength,
      enableWorker: true,
      lowLatencyMode: state.bufferMode === "LOW",
    });
    let recoveredNetwork = false;
    let recoveredMedia = false;
    let triedNativeFallback = false;

    if (onEngineChange) onEngineChange("HLS.js");
    hls.loadSource(url);
    hls.attachMedia(video);
    hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      if (onReady) onReady();
      video.play().catch(() => {});
    });
    hls.on(window.Hls.Events.ERROR, (_, data) => {
      if (!data?.fatal) return;
      if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR && !recoveredNetwork) {
        recoveredNetwork = true;
        hls.startLoad();
        return;
      }
      if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && !recoveredMedia) {
        recoveredMedia = true;
        hls.recoverMediaError();
        return;
      }
      // Fallback automático único para <video> nativo quando o navegador suporta HLS nativo
      if (canPlayNativeHls && !triedNativeFallback) {
        triedNativeFallback = true;
        destroyHls(hls);
        attachNative("<video> Nativo");
        return;
      }
      if (onError) onError(classifyPlaybackError(url, data, null));
    });
    return hls;
  }

  if (forceNative || !isM3u8 || canPlayNativeHls) {
    attachNative(forceNative ? "<video> Nativo" : "HTML5 Nativo");
    return null;
  }

  if (onError) {
    onError({
      title: "HLS não suportado neste navegador",
      message: "O player HLS.js não foi carregado e este navegador não suporta .m3u8 nativamente.",
      isNetworkOrCors: false,
    });
  }
  return null;
}

function updatePlayerPlayPauseLabel() {
  const video = document.getElementById("video-element");
  const label = document.getElementById("btn-player-play-pause-label");
  if (!video || !label) return;
  label.textContent = video.paused ? "Reproduzir" : "Pausar";
}

function togglePlayerPlayPause() {
  const video = document.getElementById("video-element");
  if (!video) return;
  if (video.paused) video.play().catch(() => {});
  else video.pause();
  updatePlayerPlayPauseLabel();
}

function openPlayer(opts) {
  const overlay = document.getElementById("overlay-player");
  if (overlay.classList.contains("hidden")) {
    state.playerReturnFocusEl = document.activeElement;
  }
  state.activePlayback = { ...opts, forceNative: Boolean(opts.forceNative) };

  const video = document.getElementById("video-element");
  const status = document.getElementById("player-status-banner");
  const statusTitle = document.getElementById("player-status-title");
  const statusText = document.getElementById("player-status-text");
  const spinner = document.getElementById("player-loading-spinner");
  const errorActions = document.getElementById("player-error-actions");
  const engineBadge = document.getElementById("player-engine-badge");
  const extBtn = document.getElementById("btn-player-open-external");

  document.getElementById("player-title").textContent = opts.title || "Rocket Pro";
  document.getElementById("player-subtitle").textContent = opts.subtitle || "";

  const hasList = Array.isArray(opts.episodeList) && opts.episodeList.length > 1;
  document.getElementById("btn-player-prev-ep").classList.toggle("hidden", !hasList || opts.epIndex <= 0);
  document.getElementById("btn-player-next-ep").classList.toggle("hidden", !hasList || opts.epIndex >= opts.episodeList.length - 1);

  overlay.classList.remove("hidden");
  status.classList.remove("hidden", "error");
  statusTitle.classList.add("hidden");
  spinner.classList.remove("hidden");
  errorActions.classList.add("hidden");
  statusText.textContent = state.activePlayback.forceNative
    ? "Carregando no player <video> nativo..."
    : "Carregando stream...";

  const showError = (errInfo) => {
    spinner.classList.add("hidden");
    status.classList.add("error");
    status.classList.remove("hidden");
    statusTitle.classList.remove("hidden");
    statusTitle.textContent = errInfo.title || "Falha ao reproduzir stream";
    statusText.textContent = errInfo.message || "Erro de rede ou CORS.";
    errorActions.classList.remove("hidden");
    extBtn.onclick = () => {
      const target = safeUrl(opts.url);
      if (target) window.open(target, "_blank", "noopener,noreferrer");
    };
  };

  if (state.hlsMain) { destroyHls(state.hlsMain); state.hlsMain = null; }
  video.onplaying = null;
  video.onpause = null;
  video.onplay = null;
  video.onloadedmetadata = null;
  video.onerror = null;

  state.hlsMain = attachStreamToVideo(video, opts.url, {
    isLive: opts.isLive,
    forceNative: state.activePlayback.forceNative,
    onEngineChange: (label) => {
      if (engineBadge) engineBadge.textContent = label;
    },
    onReady: () => {
      status.classList.add("hidden");
      status.classList.remove("error");
    },
    onError: showError,
  });

  video.onplay = updatePlayerPlayPauseLabel;
  video.onpause = updatePlayerPlayPauseLabel;
  video.onplaying = () => {
    status.classList.add("hidden");
    status.classList.remove("error");
    updatePlayerPlayPauseLabel();
    state.lastTechInfo = {
      title: opts.title,
      resolution: `${video.videoWidth || 0}×${video.videoHeight || 0}`,
      bufferMode: BUFFER_MODES[state.bufferMode].short,
      engine: engineBadge ? engineBadge.textContent : "HTML5 Video",
    };
    persistState();
  };
  video.onloadedmetadata = () => {
    if (opts.startSec > 2 && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(opts.startSec, Math.max(0, video.duration - 5));
    }
  };
  video.onerror = () => {
    // Se falhar no modo HLS.js, o handler interno já cuida do fallback ou erro
    if (!state.hlsMain) {
      showError(classifyPlaybackError(opts.url, null, video.error));
    }
  };

  updatePlayerPlayPauseLabel();
  setTimeout(() => document.getElementById("btn-player-play-pause").focus(), 60);
}

function closePlayer() {
  const video = document.getElementById("video-element");
  const opts = state.activePlayback;
  if (opts && !opts.isLive && opts.mediaKey && video.currentTime > 3) {
    saveWatchProgress({
      mediaKey: opts.mediaKey,
      title: opts.title,
      subtitle: opts.subtitle,
      posterUrl: opts.posterUrl || "",
      streamUrl: opts.url,
      currentSec: video.currentTime,
      durationSec: Number.isFinite(video.duration) ? video.duration : 0,
    });
  }
  if (state.hlsMain) { destroyHls(state.hlsMain); state.hlsMain = null; }
  video.onplaying = null;
  video.onpause = null;
  video.onplay = null;
  video.onloadedmetadata = null;
  video.onerror = null;
  video.pause();
  video.removeAttribute("src");
  video.load();
  state.activePlayback = null;
  document.getElementById("overlay-player").classList.add("hidden");
  if (state.selectedTab === "HOME") renderCurrentTab();
  const returnEl = state.playerReturnFocusEl;
  state.playerReturnFocusEl = null;
  if (returnEl && typeof returnEl.focus === "function" && document.body.contains(returnEl)) {
    setTimeout(() => focusElement(returnEl), 50);
  } else {
    setTimeout(() => focusFirstInActiveLayer(), 50);
  }
}

// =====================================================================
// 100% KEYBOARD & SMART TV REMOTE D-PAD SPATIAL NAVIGATION
// =====================================================================
function getActiveLayerRoot() {
  const modal = document.getElementById("modal-backdrop");
  if (!modal.classList.contains("hidden")) return modal;
  const player = document.getElementById("overlay-player");
  if (!player.classList.contains("hidden")) return player;
  const details = document.getElementById("overlay-details");
  if (!details.classList.contains("hidden")) return details;
  return document.querySelector(".screen:not(.hidden)") || document.body;
}

function getFocusableElements(root) {
  return Array.from(root.querySelectorAll('[data-focusable="true"], button, input, select, a[href]'))
    .filter((node) => {
      if (node.disabled || node.getAttribute("aria-hidden") === "true") return false;
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && window.getComputedStyle(node).visibility !== "hidden";
    });
}

function focusElement(node) {
  if (!node) return;
  document.querySelectorAll(".tv-focused").forEach((n) => n.classList.remove("tv-focused"));
  node.classList.add("tv-focused");
  node.focus({ preventScroll: false });
  node.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
}

function focusFirstInActiveLayer() {
  const list = getFocusableElements(getActiveLayerRoot());
  if (list.length) focusElement(list[0]);
}

function moveSpatialFocus(direction) {
  const root = getActiveLayerRoot();
  const inMainScreen = root.id === "screen-main";
  const topbar = document.getElementById("main-topbar");
  const current = document.activeElement;

  // Navegação horizontal dedicada dentro da barra superior (auto-ocultável)
  if (inMainScreen && topbar && topbar.contains(current) && isTopbarAutoHideEnabled()) {
    const topItems = getTopbarInteractiveItems();
    const idx = topItems.indexOf(current);
    if (direction === "ArrowRight" && idx >= 0) {
      focusElement(topItems[(idx + 1) % topItems.length]);
      showTopbar(true);
      return;
    }
    if (direction === "ArrowLeft" && idx >= 0) {
      focusElement(topItems[(idx - 1 + topItems.length) % topItems.length]);
      showTopbar(true);
      return;
    }
    if (direction === "ArrowDown") {
      focusContentFromTopbar();
      return;
    }
    if (direction === "ArrowUp") {
      showTopbar(true);
      return;
    }
  }

  // Em desktop/TV no #screen-main, navega dentro de #tab-viewport; ao apertar ArrowUp na primeira fileira/carrossel, revela o cabeçalho superior
  const searchScope =
    inMainScreen && isTopbarAutoHideEnabled() && document.getElementById("tab-viewport")
      ? document.getElementById("tab-viewport")
      : root;
  const candidates = getFocusableElements(searchScope);
  if (!candidates.length) {
    if (inMainScreen && direction === "ArrowUp" && isTopbarAutoHideEnabled()) {
      focusActiveTopbarItem();
    }
    return;
  }
  if (!current || !searchScope.contains(current) || !candidates.includes(current)) {
    focusElement(candidates[0]);
    return;
  }

  const cr = current.getBoundingClientRect();
  const cx = cr.left + cr.width / 2;
  const cy = cr.top + cr.height / 2;

  let best = null;
  let bestScore = Infinity;

  for (const elNode of candidates) {
    if (elNode === current) continue;
    const r = elNode.getBoundingClientRect();
    const ex = r.left + r.width / 2;
    const ey = r.top + r.height / 2;
    const dx = ex - cx;
    const dy = ey - cy;

    let valid = false;
    let primary = 0;
    let secondary = 0;

    if (direction === "ArrowRight" && dx > 6) { valid = true; primary = dx; secondary = Math.abs(dy); }
    else if (direction === "ArrowLeft" && dx < -6) { valid = true; primary = -dx; secondary = Math.abs(dy); }
    else if (direction === "ArrowDown" && dy > 6) { valid = true; primary = dy; secondary = Math.abs(dx); }
    else if (direction === "ArrowUp" && dy < -6) { valid = true; primary = -dy; secondary = Math.abs(dx); }

    if (!valid) continue;
    const score = primary + secondary * 2.4;
    if (score < bestScore) { bestScore = score; best = elNode; }
  }

  if (best) {
    focusElement(best);
    return;
  }

  // Sem elementos acima no conteúdo (ex.: carrossel ou primeira fileira) -> revela barra superior e foca aba ativa
  if (inMainScreen && direction === "ArrowUp" && isTopbarAutoHideEnabled()) {
    focusActiveTopbarItem();
  }
}

function handleGlobalBack() {
  if (!document.getElementById("modal-backdrop").classList.contains("hidden")) { closeModal(); return; }
  if (!document.getElementById("overlay-player").classList.contains("hidden")) { closePlayer(); return; }
  if (!document.getElementById("overlay-details").classList.contains("hidden")) { closeDetails(); return; }
  if (!document.getElementById("screen-profile-editor").classList.contains("hidden")) { routeAfterAuth(); return; }
  if (!document.getElementById("screen-profiles").classList.contains("hidden") && state.isManagingProfiles) {
    state.isManagingProfiles = false; renderProfilesScreen(); return;
  }
  const topbar = document.getElementById("main-topbar");
  if (
    !document.getElementById("screen-main").classList.contains("hidden") &&
    topbar &&
    topbar.contains(document.activeElement) &&
    isTopbarAutoHideEnabled()
  ) {
    focusContentFromTopbar();
    return;
  }
  if (!document.getElementById("screen-main").classList.contains("hidden") && state.selectedTab !== "HOME") {
    selectTab("HOME");
  }
}

document.addEventListener("focusin", (e) => {
  document.querySelectorAll(".tv-focused").forEach((n) => n.classList.remove("tv-focused"));
  if (e.target && e.target.matches('[data-focusable="true"], button, input')) {
    e.target.classList.add("tv-focused");
  }
  const topbar = document.getElementById("main-topbar");
  if (topbar && topbar.contains(e.target)) {
    showTopbar(true);
  }
});

document.addEventListener("keydown", (e) => {
  const key = e.key;
  const tag = document.activeElement?.tagName;
  const isTextInput = tag === "INPUT" || tag === "TEXTAREA";

  // Player-specific remote controls
  if (!document.getElementById("overlay-player").classList.contains("hidden")) {
    const video = document.getElementById("video-element");
    if (key === "Escape" || key === "Backspace") { e.preventDefault(); closePlayer(); return; }
    if (key === "MediaPlayPause" || (key === " " && document.activeElement?.tagName !== "BUTTON")) {
      e.preventDefault();
      togglePlayerPlayPause();
      return;
    }
    if (key === "ArrowLeft" && document.activeElement === video) {
      e.preventDefault(); video.currentTime = Math.max(0, video.currentTime - 10); return;
    }
    if (key === "ArrowRight" && document.activeElement === video) {
      e.preventDefault(); video.currentTime = Math.min(video.duration || 0, video.currentTime + 10); return;
    }
  }

  if (key === "Escape" || (key === "Backspace" && !isTextInput)) {
    e.preventDefault();
    handleGlobalBack();
    return;
  }

  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
    if (isTextInput && (key === "ArrowLeft" || key === "ArrowRight")) return;
    e.preventDefault();
    moveSpatialFocus(key);
    return;
  }

  if (key === "Enter" && document.activeElement && document.activeElement.tagName === "BUTTON") {
    e.preventDefault();
    document.activeElement.click();
  }
});

// =====================================================================
// INITIALIZATION & EVENT WIRING
// =====================================================================
function wireEvents() {
  document.getElementById("login-form").addEventListener("submit", handleLoginSubmit);
  document.getElementById("btn-demo-preview").addEventListener("click", enterDemoMode);
  const btnLoginFb = document.getElementById("btn-login-firebase-config");
  if (btnLoginFb) btnLoginFb.addEventListener("click", openFirebaseConfigModal);

  document.getElementById("btn-toggle-password").addEventListener("click", () => {
    const input = document.getElementById("input-senha");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    document.getElementById("icon-eye-open").style.display = show ? "none" : "block";
    document.getElementById("icon-eye-off").style.display = show ? "block" : "none";
  });

  document.getElementById("btn-welcome-start").addEventListener("click", () => {
    openProfileEditor({ id: `perfil_${Date.now()}`, name: "", avatarId: "avatar_1_red_smile" }, true, true);
  });
  document.getElementById("btn-welcome-switch").addEventListener("click", () => {
    switchAccountRuntimeContext();
    state.credentials = null;
    persistState();
    showScreen("screen-login");
  });

  document.getElementById("btn-manage-profiles").addEventListener("click", () => {
    state.isManagingProfiles = !state.isManagingProfiles;
    renderProfilesScreen();
  });

  document.getElementById("btn-editor-back").addEventListener("click", () => routeAfterAuth());
  document.getElementById("btn-editor-cancel").addEventListener("click", () => routeAfterAuth());
  document.getElementById("btn-editor-save").addEventListener("click", () => {
    const name = document.getElementById("input-profile-name").value.trim();
    if (!name) { showToast("Digite um nome para o perfil."); return; }
    const bucket = getAccountBucket();
    const saved = { ...state.editingProfile, name };
    if (state.isCreatingNewProfile) bucket.profiles.push(saved);
    else bucket.profiles = bucket.profiles.map((p) => (p.id === saved.id ? saved : p));
    bucket.hasCompletedOnboarding = true;
    state.activeProfileId = state.isFirstOnboardingProfile ? saved.id : state.activeProfileId;
    state.editingProfile = null;
    persistState();
    routeAfterAuth();
  });
  document.getElementById("btn-editor-delete").addEventListener("click", () => {
    const bucket = getAccountBucket();
    if (bucket.profiles.length <= 1) return;
    bucket.profiles = bucket.profiles.filter((p) => p.id !== state.editingProfile.id);
    if (state.activeProfileId === state.editingProfile.id) state.activeProfileId = null;
    state.editingProfile = null;
    persistState();
    routeAfterAuth();
  });

  document.getElementById("btn-top-search").addEventListener("click", () => selectTab("SEARCH", true));
  document.getElementById("btn-top-favorites").addEventListener("click", () => selectTab("FAVORITES", true));

  // Mouse & focus listeners para auto-hide da barra superior
  const hoverZone = document.getElementById("topbar-hover-zone");
  const topbar = document.getElementById("main-topbar");
  if (hoverZone) {
    hoverZone.addEventListener("mouseenter", () => {
      isMouseNearTop = true;
      if (!isOverlayOpen()) showTopbar(true);
    });
    hoverZone.addEventListener("mouseleave", () => {
      isMouseNearTop = false;
      scheduleHideTopbar(700);
    });
  }
  if (topbar) {
    topbar.addEventListener("mouseenter", () => {
      isPointerInsideTopbar = true;
      showTopbar(true);
    });
    topbar.addEventListener("mouseleave", () => {
      isPointerInsideTopbar = false;
      scheduleHideTopbar(650);
    });
    topbar.addEventListener("focusout", () => {
      setTimeout(() => {
        if (!topbar.contains(document.activeElement)) {
          scheduleHideTopbar(550);
        }
      }, 0);
    });
  }
  document.addEventListener("mousemove", (e) => {
    if (document.getElementById("screen-main").classList.contains("hidden") || isOverlayOpen()) return;
    if (!isTopbarAutoHideEnabled()) return;
    if (e.clientY <= 40) {
      isMouseNearTop = true;
      showTopbar(true);
    } else if (e.clientY > 100 && isMouseNearTop) {
      isMouseNearTop = false;
      scheduleHideTopbar(650);
    }
  });
  window.addEventListener("resize", () => {
    if (!isTopbarAutoHideEnabled()) showTopbar(true);
    else if (topbar && !topbar.contains(document.activeElement) && !isPointerInsideTopbar && !isMouseNearTop) {
      hideTopbarImmediate();
    }
  });
  document.getElementById("btn-top-profile").addEventListener("click", () => {
    const profile = getActiveProfile();
    if (!profile) return;
    openModal(profile.name, [
      el("button", { type: "button", class: "btn btn-secondary btn-block", "data-focusable": "true", text: "Trocar de Perfil", onClick: () => { closeModal(); state.activeProfileId = null; routeAfterAuth(); } }),
      el("button", { type: "button", class: "btn btn-secondary btn-block", "data-focusable": "true", text: "Editar Nome e Avatar", onClick: () => { closeModal(); openProfileEditor(profile, false, false); } }),
      el("button", { type: "button", class: "btn btn-primary btn-block", "data-focusable": "true", text: "Conta e Configurações", onClick: () => { closeModal(); selectTab("ACCOUNT"); } }),
    ]);
  });

  document.getElementById("btn-player-close").addEventListener("click", closePlayer);
  document.getElementById("btn-player-error-back").addEventListener("click", closePlayer);
  document.getElementById("btn-player-play-pause").addEventListener("click", togglePlayerPlayPause);
  document.getElementById("btn-player-back-10").addEventListener("click", () => {
    const v = document.getElementById("video-element");
    v.currentTime = Math.max(0, (v.currentTime || 0) - 10);
  });
  document.getElementById("btn-player-fwd-10").addEventListener("click", () => {
    const v = document.getElementById("video-element");
    if (Number.isFinite(v.duration)) v.currentTime = Math.min(v.duration, (v.currentTime || 0) + 10);
    else v.currentTime = (v.currentTime || 0) + 10;
  });
  document.getElementById("btn-player-retry").addEventListener("click", () => {
    if (state.activePlayback) openPlayer({ ...state.activePlayback, forceNative: false });
  });
  document.getElementById("btn-player-native-fallback").addEventListener("click", () => {
    if (state.activePlayback) openPlayer({ ...state.activePlayback, forceNative: true });
  });
  document.getElementById("btn-player-fullscreen").addEventListener("click", () => {
    const wrap = document.querySelector(".player-wrapper");
    if (!document.fullscreenElement) wrap.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  document.getElementById("btn-player-prev-ep").addEventListener("click", () => {
    const o = state.activePlayback;
    if (o && o.epIndex > 0) {
      const ep = o.episodeList[o.epIndex - 1];
      openPlayer({ ...o, title: `${ep.seriesTitle} — ${ep.title}`, url: ep.streamUrl, mediaKey: `SERIES_${ep.seriesId}_EP_${ep.id}`, epIndex: o.epIndex - 1, startSec: 0, forceNative: false });
    }
  });
  document.getElementById("btn-player-next-ep").addEventListener("click", () => {
    const o = state.activePlayback;
    if (o && o.epIndex < o.episodeList.length - 1) {
      const ep = o.episodeList[o.epIndex + 1];
      openPlayer({ ...o, title: `${ep.seriesTitle} — ${ep.title}`, url: ep.streamUrl, mediaKey: `SERIES_${ep.seriesId}_EP_${ep.id}`, epIndex: o.epIndex + 1, startSec: 0, forceNative: false });
    }
  });

  document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });
}

function bootstrap() {
  initLogoFallbacks();
  loadPersistedState();
  initLoginMosaic();
  wireEvents();
  setTimeout(() => {
    routeAfterAuth();
  }, 900);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
