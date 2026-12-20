/**
 * Rocket Pro — Módulo auxiliar para Media Station X (MSX)
 * Zero-bundler ES Module compatível com hospedagem estática HTTPS.
 *
 * Referência oficial:
 *  - Start Parameter: menu:https://rockettapp.github.io/pro/data/menu.json
 *
 * Importante:
 *  - O Media Station X lê menus, grades e metadados em formato JSON e NÃO executa código Android
 *    (Kotlin, Jetpack Compose, Intent, ExoPlayer ou ViewModel).
 *  - Recursos dinâmicos (login Xtream, Firestore, perfis isolados, filtro de Futebol por DNS)
 *    ou streams HTTP/CORS restritos exigem abertura externa (link:) ou adaptação via plugin MSX / proxy HTTPS.
 */

export const MSX_MENU_URL = "https://rockettapp.github.io/pro/data/menu.json";
export const MSX_START_PARAMETER = `menu:${MSX_MENU_URL}`;
export const MSX_VERSION = "1.0.0";

export const MSX_START_OBJECT = Object.freeze({
  name: "Rocket Pro",
  version: MSX_VERSION,
  parameter: MSX_START_PARAMETER,
});

export const MSX_CAPABILITIES = Object.freeze({
  nativeJson: [
    "Menus laterais e navegação por seções (menu.json)",
    "Grades, carrosséis e listas de conteúdo (content.json)",
    "Metadados: título, subtítulo, sinopse, ano, classificação, pôster, imagem de fundo e badges",
    "Botões de ação declarativos (content:, menu:, info:, link:, video:, audio:)",
    "Navegação nativa por controle remoto de TV (D-Pad, OK e Voltar)",
  ],
  requiresExternalOrPlugin: [
    "Login e validação de códigos no Cloud Firestore (Firebase Web SDK)",
    "Autenticação Xtream Codes e listagem dinâmica por usuário/senha/DNS",
    "Perfis, avatares, favoritos e Continuar Assistindo isolados por conta/DNS",
    "Filtro dinâmico da aba Futebol cruzando agenda ESPN com os canais ativos do DNS",
    "Fallback avançado de player (hls.js com recuperação de erro/buffer customizado)",
    "Reprodução de streams HTTP em contexto HTTPS (Mixed Content) ou servidores sem CORS",
  ],
  unsupported: [
    "Execução direta de APKs ou código Android (Kotlin, Jetpack Compose, Intent, ExoPlayer, ViewModel)",
    "Garantia universal de reprodução HTTP/CORS/HLS em todas as Smart TVs (varia por SO e fabricante)",
  ],
});

function validateHttpUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch (_) {}
  return "";
}

function sanitizeText(raw, fallback = "") {
  const text = String(raw ?? "").trim();
  return text || fallback;
}

/**
 * Monta um Start Object válido para o arquivo `start.json` do Media Station X.
 */
export function buildMsxStartObject(options = {}) {
  const name = sanitizeText(options.name, "Rocket Pro");
  const version = sanitizeText(options.version, MSX_VERSION);
  const menuUrl = validateHttpUrl(options.menuUrl || MSX_MENU_URL);
  if (!menuUrl) {
    throw new Error("URL de menu MSX inválida. Informe uma URL http:// ou https:// válida.");
  }
  return {
    name,
    version,
    parameter: `menu:${menuUrl}`,
  };
}

/**
 * Detecta de forma segura se a página está sendo aberta a partir do ambiente Media Station X.
 */
export function detectMsxEnvironment() {
  if (typeof window === "undefined") {
    return { isMsx: false, platform: "server", startParameter: MSX_START_PARAMETER };
  }
  const ua = String(navigator.userAgent || "").toLowerCase();
  const ref = String(document.referrer || "").toLowerCase();
  const params = new URLSearchParams(window.location.search || "");
  const isMsx =
    ua.includes("mediastationx") ||
    ua.includes("msx") ||
    ref.includes("msx.benzac.de") ||
    params.get("msx") === "1" ||
    params.has("msx_platform");

  return {
    isMsx,
    platform: params.get("msx_platform") || (isMsx ? "msx" : "web"),
    startParameter: MSX_START_PARAMETER,
    menuUrl: MSX_MENU_URL,
  };
}

/**
 * Decide a ação MSX mais segura para um item do catálogo ou canal ao vivo.
 * Streams HTTP sob página HTTPS ou links não suportados caem para abertura externa (`link:`).
 */
export function resolveMsxItemAction(item, options = {}) {
  const streamUrl = validateHttpUrl(item?.streamUrl || item?.url || "");
  const externalAppUrl = validateHttpUrl(options.webAppUrl || "");
  const preferExternal = Boolean(options.preferExternal);
  const isHttpsHost =
    options.requireHttps !== undefined
      ? Boolean(options.requireHttps)
      : typeof window !== "undefined" && window.location.protocol === "https:";

  if (!streamUrl) {
    if (externalAppUrl) {
      return { action: `link:${externalAppUrl}`, mode: "external_app", warning: "Sem URL direta; abrir no app Web." };
    }
    return { action: "info:Este item exige autenticação ou adaptação via plugin MSX.", mode: "info", warning: "URL indisponível." };
  }

  const isHttpStream = /^http:\/\//i.test(streamUrl);
  const isHls = /\.m3u8(\?|$)/i.test(streamUrl) || Boolean(item?.isLive);

  if (preferExternal || (isHttpsHost && isHttpStream)) {
    return {
      action: `link:${streamUrl}`,
      mode: "external_link",
      warning: isHttpStream
        ? "Stream HTTP detectado em ambiente HTTPS (Mixed Content). Pode falhar em TVs sem suporte ou exigir proxy HTTPS/abertura externa."
        : "Configurado para abertura externa.",
    };
  }

  return {
    action: `video:${streamUrl}`,
    mode: isHls ? "native_hls" : "native_video",
    warning: isHls
      ? "A reprodução .m3u8 depende do player nativo da Smart TV e de cabeçalhos CORS válidos."
      : "",
  };
}

/**
 * Converte itens do catálogo Rocket Pro em uma grade JSON nativa do Media Station X (`content.json`).
 */
export function buildMsxContentGrid(options = {}) {
  const headline = sanitizeText(options.headline, "Rocket Pro");
  const rawItems = Array.isArray(options.items) ? options.items : [];
  const defaultLayout = sanitizeText(options.layout, "0,0,2,3");

  const items = rawItems.map((it) => {
    const { action, warning } = resolveMsxItemAction(it, options);
    const metaParts = [];
    if (it.year) metaParts.push(String(it.year));
    if (it.ageRating) metaParts.push(`Class. ${it.ageRating}`);
    if (it.rating) metaParts.push(`★ ${it.rating}`);

    const card = {
      title: sanitizeText(it.title || it.name, "Título"),
      titleFooter: metaParts.join(" • ") || sanitizeText(it.subtitle, ""),
      action,
    };

    const image = validateHttpUrl(it.imageUrl || it.streamIcon || "");
    if (image) card.image = image;

    const plot = sanitizeText(it.plot, "");
    if (plot) card.text = warning ? `${plot}\n\nAviso: ${warning}` : plot;
    else if (warning) card.text = `Aviso: ${warning}`;

    if (it.type === "LIVE" || it.isLive) {
      card.badge = "AO VIVO";
      card.badgeColor = "msx-red";
    } else if (it.rating) {
      card.badge = `★ ${it.rating}`;
    }

    return card;
  });

  return {
    type: "list",
    headline,
    template: {
      type: "separate",
      layout: defaultLayout,
      color: "msx-glass",
      imageFiller: "cover",
    },
    items,
  };
}

/**
 * Gera uma estrutura `menu.json` compatível com Media Station X para o Rocket Pro.
 * Itens dinâmicos que não podem rodar puramente via JSON apontam para abertura externa (`link:`).
 */
export function buildMsxMenuJson(options = {}) {
  const headline = sanitizeText(options.headline, "Rocket Pro");
  const webAppUrl = validateHttpUrl(options.webAppUrl || "");
  const menuBase = validateHttpUrl(options.menuBaseUrl || MSX_MENU_URL);
  const logoUrl = validateHttpUrl(options.logoUrl || "");
  const baseDir = menuBase ? menuBase.replace(/\/[^/]*$/, "") : "";

  const sectionData = (fileName, fallbackLabel) =>
    baseDir
      ? `content:${baseDir}/${fileName}`
      : webAppUrl
      ? `link:${webAppUrl}`
      : `info:${fallbackLabel} requer hospedagem do JSON ou plugin MSX.`;

  const menu = [
    {
      icon: "home",
      label: "Início",
      data: sectionData("home.json", "Início"),
    },
    {
      icon: "live-tv",
      label: "TV ao Vivo",
      data: sectionData("live.json", "TV ao Vivo"),
    },
    {
      icon: "movie",
      label: "Filmes",
      data: sectionData("movies.json", "Filmes"),
    },
    {
      icon: "tv",
      label: "Séries",
      data: sectionData("series.json", "Séries"),
    },
    {
      icon: "sports-soccer",
      label: "Futebol",
      data: webAppUrl
        ? `link:${webAppUrl}`
        : `info:O filtro de Futebol por canais ativos do DNS exige o app Web ou plugin MSX.`,
    },
    {
      icon: "account-circle",
      label: "Conta",
      data: webAppUrl
        ? `link:${webAppUrl}`
        : `info:Login Firestore, credenciais Xtream e perfis isolados exigem o app Web ou plugin MSX.`,
    },
  ];

  const doc = {
    headline,
    menu,
  };
  if (logoUrl) doc.logo = logoUrl;
  return doc;
}

/**
 * Busca e valida o menu remoto do Media Station X (`https://rockettapp.github.io/pro/data/menu.json`).
 */
export async function fetchMsxMenu(menuUrl = MSX_MENU_URL) {
  const safeTarget = validateHttpUrl(menuUrl);
  if (!safeTarget) {
    return {
      ok: false,
      error: "URL do menu MSX inválida.",
      isNetworkOrCors: false,
    };
  }
  try {
    const response = await fetch(safeTarget, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `Falha ao carregar menu.json (HTTP ${response.status}).`,
        isNetworkOrCors: true,
      };
    }
    const data = await response.json();
    if (!data || typeof data !== "object" || !Array.isArray(data.menu)) {
      return {
        ok: false,
        error: "O JSON retornado não segue o formato de menu esperado pelo Media Station X (propriedade 'menu' ausente).",
        isNetworkOrCors: false,
      };
    }
    return {
      ok: true,
      url: safeTarget,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        "Erro de rede ou CORS ao acessar o menu do Media Station X. Verifique se o servidor HTTPS envia Access-Control-Allow-Origin.",
      details: String(err?.message || ""),
      isNetworkOrCors: true,
    };
  }
}

/**
 * Abre uma URL externa validada (http/https) de forma segura.
 */
export function openExternalMsxUrl(rawUrl) {
  const target = validateHttpUrl(rawUrl);
  if (!target || typeof window === "undefined") return false;
  window.open(target, "_blank", "noopener,noreferrer");
  return true;
}
