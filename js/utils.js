/**
 * Funciones puras y sin acceso al DOM.
 *
 * Se extraen aquí para poder probarlas con `node --test` sin cargar la interfaz.
 * `js/app.js`, `js/videos.js` y `js/state.js` importan estas mismas implementaciones.
 */

export function getCountdownParts(targetEpoch, nowEpoch = Date.now()) {
  const empty = {
    finished: false,
    remainingMs: 0,
    totalSeconds: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  };
  if (!Number.isFinite(targetEpoch) || !Number.isFinite(nowEpoch)) return empty;

  const remainingMs = targetEpoch - nowEpoch;
  if (remainingMs <= 0) return { ...empty, finished: true };

  const totalSeconds = Math.floor(remainingMs / 1000);
  return {
    finished: false,
    remainingMs,
    totalSeconds,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60
  };
}

export function shouldPersistCelebrated2027({ simulated = false, alreadyCelebrated = false } = {}) {
  return simulated !== true && alreadyCelebrated !== true;
}

export function isValidYoutubeId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value);
}

export function extractYoutubeId(value) {
  const input = typeof value === 'string' ? value.trim().slice(0, 500) : '';
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  if (idPattern.test(input)) return input;

  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  const acceptedHosts = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'youtu.be',
    'www.youtu.be',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com'
  ]);
  if (!acceptedHosts.has(host)) return null;

  let candidate = '';
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidate = url.pathname.split('/').filter(Boolean)[0] || '';
  } else if (url.pathname === '/watch') {
    candidate = url.searchParams.get('v') || '';
  } else {
    const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
    candidate = match ? match[1] : '';
  }
  return idPattern.test(candidate) ? candidate : null;
}

export function validArchiveIdentifier(identifier) {
  return typeof identifier === 'string' &&
    identifier.length <= 200 &&
    /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,198}[A-Za-z0-9])?$/.test(identifier);
}

export function extractArchiveIdentifier(value) {
  const input = typeof value === 'string' ? value.trim().slice(0, 500) : '';
  let url;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    !['archive.org', 'www.archive.org'].includes(url.hostname.toLowerCase()) ||
    url.username ||
    url.password ||
    url.port
  ) return null;
  const match = url.pathname.match(/^\/(?:details|embed)\/([^/]+)\/?$/);
  if (!match) return null;
  try {
    const identifier = decodeURIComponent(match[1]);
    return validArchiveIdentifier(identifier) ? identifier : null;
  } catch {
    return null;
  }
}

export function parseVideoLink(value) {
  const youtubeId = extractYoutubeId(value);
  if (youtubeId) return { provider: 'youtube', id: youtubeId };
  const archiveId = extractArchiveIdentifier(value);
  return archiveId ? { provider: 'archive', id: archiveId } : null;
}

export const MAX_IMPORT_BYTES = 1024 * 1024;

function isRecordValue(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Puerta de entrada pura del esquema de importación (versiones 1 a 5).
 * Comprueba versión, claves exactas por versión, `exportedAt` y
 * `celebrated2027`. La validación profunda de cada campo sigue en
 * `js/state.js` (`normalizeUserData`), que reutiliza esta función.
 */
export function validateImportSchema(value) {
  if (!isRecordValue(value)) {
    return { ok: false, errors: ['El archivo no es un objeto JSON válido.'] };
  }

  const commonKeys = [
    'schemaVersion',
    'exportedAt',
    'favorites',
    'lastStation',
    'radioHistory',
    'celebrated2027',
    'settings',
    'wishes'
  ];
  const versionTwoKeys = [...commonKeys, 'stats', 'lastArchiveVideo', 'videoQueue'];
  const versionThreeKeys = [...versionTwoKeys, 'videoHistory'];
  const versionFourKeys = [...versionThreeKeys, 'milestones'];
  const versionFiveKeys = [...versionFourKeys, 'radioNotes'];
  const keysByVersion = {
    1: commonKeys,
    2: versionTwoKeys,
    3: versionThreeKeys,
    4: versionFourKeys,
    5: versionFiveKeys
  };

  const errors = [];
  if (![1, 2, 3, 4, 5].includes(value.schemaVersion)) {
    errors.push('schemaVersion debe ser 1, 2, 3, 4 o 5.');
  } else {
    const expectedKeys = keysByVersion[value.schemaVersion];
    const keys = Object.keys(value);
    if (
      keys.length !== expectedKeys.length ||
      expectedKeys.some((key) => !keys.includes(key))
    ) {
      errors.push('Faltan o sobran campos en el esquema de importación.');
    }
  }
  if (
    typeof value.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.exportedAt))
  ) {
    errors.push('exportedAt debe ser una fecha ISO válida.');
  }
  if (typeof value.celebrated2027 !== 'boolean') {
    errors.push('celebrated2027 debe ser true o false.');
  }

  return { ok: errors.length === 0, errors };
}

export function isImportSizeWithinLimit(serialized) {
  return typeof serialized === 'string' &&
    new TextEncoder().encode(serialized).length <= MAX_IMPORT_BYTES;
}

/**
 * El diario de la Noche solo genera entradas en la pestaña que origina el
 * cambio. Las demás pestañas reciben el cambio como `remote: true` (vía
 * BroadcastChannel `del-27-sync`) y solo refrescan su snapshot; la entrada
 * les llega ya escrita por el canal propio de la Noche. Sin este filtro, el
 * orden de llegada entre ambos canales podía duplicar entradas.
 */
export function shouldRecordDiaryChange(change) {
  return change?.remote !== true;
}

/**
 * Entradas automáticas del diario al pasar de un snapshot de estado a otro.
 * Función pura: devuelve [{ kind, text }] en el orden de registro habitual.
 */
export function collectDiaryEntries(previous, next) {
  if (!previous || !next) return [];
  const entries = [];

  if (Number(next.wishCount) > Number(previous.wishCount)) {
    entries.push({
      kind: 'deseo',
      text: `Nuevo deseo/propósito añadido (${next.wishCount} en total).`
    });
  }
  if (Number(next.completedCount) > Number(previous.completedCount)) {
    entries.push({
      kind: 'deseo',
      text: 'Propósito de 2027 marcado como cumplido.'
    });
  }
  if (next.lastRadioKey && next.lastRadioKey !== previous.lastRadioKey) {
    entries.push({
      kind: 'radio',
      text: `Escuchaste: ${next.lastRadioLabel}.`
    });
  }
  if (next.lastVideoKey && next.lastVideoKey !== previous.lastVideoKey) {
    entries.push({
      kind: 'video',
      text: `Abriste el vídeo: ${next.lastVideoLabel}.`
    });
  }
  if (next.celebrated === true && previous.celebrated !== true) {
    entries.push({
      kind: 'celebracion',
      text: '¡Llegó 2027! Celebración activada en DEL 27.'
    });
  }

  return entries;
}
