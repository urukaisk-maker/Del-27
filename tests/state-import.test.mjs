import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  isImportSizeWithinLimit,
  validateImportSchema
} from '../js/utils.js';

// Esquema v5 real de DEL 27: la puerta de entrada solo comprueba versión,
// claves exactas por versión, exportedAt y celebrated2027. La validación
// profunda de cada campo permanece en js/state.js (normalizeUserData),
// que reutiliza validateImportSchema.
const v5Valido = () => ({
  schemaVersion: 5,
  exportedAt: '2026-12-27T00:00:00.000Z',
  favorites: { stations: [], videos: [] },
  lastStation: null,
  radioHistory: [],
  celebrated2027: false,
  settings: {},
  wishes: [],
  stats: {},
  lastArchiveVideo: null,
  videoQueue: [],
  videoHistory: [],
  milestones: [],
  radioNotes: {}
});

test('importación: esquema v5 válido', () => {
  const result = validateImportSchema(v5Valido());
  assert.equal(result.ok, true);
  assert.equal(result.errors.length, 0);
});

test('importación: esquema v1 con sus claves comunes también supera la puerta', () => {
  const { stats, lastArchiveVideo, videoQueue, videoHistory, milestones, radioNotes, ...v1 } = v5Valido();
  const result = validateImportSchema({ ...v1, schemaVersion: 1 });
  assert.equal(result.ok, true);
  assert.equal(result.errors.length, 0);
});

test('importación: falta un campo obligatorio (settings)', () => {
  const payload = v5Valido();
  delete payload.settings;
  const result = validateImportSchema(payload);
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
});

test('importación: falta schemaVersion', () => {
  const { schemaVersion, ...sinVersion } = v5Valido();
  const result = validateImportSchema(sinVersion);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('schemaVersion')));
});

test('importación: versión desconocida', () => {
  const result = validateImportSchema({ ...v5Valido(), schemaVersion: 99 });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('schemaVersion')));
});

test('importación: JSON malformado (string), null y arrays', () => {
  assert.equal(validateImportSchema('no es un objeto').ok, false);
  assert.equal(validateImportSchema(null).ok, false);
  assert.equal(validateImportSchema([]).ok, false);
  assert.equal(validateImportSchema(undefined).ok, false);
});

test('importación: exportedAt y celebrated2027 inválidos', () => {
  assert.equal(validateImportSchema({ ...v5Valido(), exportedAt: 'ayer' }).ok, false);
  assert.equal(validateImportSchema({ ...v5Valido(), celebrated2027: 'sí' }).ok, false);
});

test('importación: tamaño > 1 MB queda fuera del límite', () => {
  assert.equal(isImportSizeWithinLimit('{}'), true);
  assert.equal(isImportSizeWithinLimit(null), false);
  assert.equal(isImportSizeWithinLimit(undefined), false);

  const grande = JSON.stringify({ datos: 'x'.repeat(1024 * 1024 + 1) });
  assert.equal(isImportSizeWithinLimit(grande), false);
});
