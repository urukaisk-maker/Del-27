import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  collectDiaryEntries,
  shouldRecordDiaryChange
} from '../js/utils.js';

const baseSnapshot = () => ({
  wishCount: 1,
  completedCount: 0,
  videoOpens: 0,
  stationCount: 1,
  lastRadioKey: 'station-A',
  lastRadioLabel: 'Cadena A',
  lastVideoKey: '',
  lastVideoLabel: '',
  queueCount: 0,
  celebrated: false
});

test('shouldRecordDiaryChange: solo la pestaña originadora genera entradas', () => {
  assert.equal(shouldRecordDiaryChange({ type: 'wishes', value: [] }), true);
  assert.equal(shouldRecordDiaryChange({ type: 'wishes', value: [], remote: false }), true);
  assert.equal(shouldRecordDiaryChange({ remote: true }), false);
  assert.equal(shouldRecordDiaryChange(undefined), true);
  assert.equal(shouldRecordDiaryChange(null), true);
});

test('collectDiaryEntries: sin cambios no genera entradas (dedupe por snapshot)', () => {
  assert.deepEqual(collectDiaryEntries(baseSnapshot(), baseSnapshot()), []);
});

test('collectDiaryEntries: nuevo deseo y propósito cumplido', () => {
  const next = { ...baseSnapshot(), wishCount: 2, completedCount: 1 };
  assert.deepEqual(collectDiaryEntries(baseSnapshot(), next), [
    { kind: 'deseo', text: 'Nuevo deseo/propósito añadido (2 en total).' },
    { kind: 'deseo', text: 'Propósito de 2027 marcado como cumplido.' }
  ]);

  // Bajar el conteo (borrado) tampoco genera entrada.
  const fewer = { ...baseSnapshot(), wishCount: 0 };
  assert.deepEqual(collectDiaryEntries(baseSnapshot(), fewer), []);
});

test('collectDiaryEntries: cambio de emisora y de vídeo', () => {
  const next = {
    ...baseSnapshot(),
    lastRadioKey: 'station-B',
    lastRadioLabel: 'Cadena B',
    lastVideoKey: 'BigBuckBunny',
    lastVideoLabel: 'Big Buck Bunny'
  };
  assert.deepEqual(collectDiaryEntries(baseSnapshot(), next), [
    { kind: 'radio', text: 'Escuchaste: Cadena B.' },
    { kind: 'video', text: 'Abriste el vídeo: Big Buck Bunny.' }
  ]);

  // Reabrir lo mismo (misma clave) no duplica.
  assert.deepEqual(collectDiaryEntries(next, { ...next }), []);
});

test('collectDiaryEntries: la celebración solo se registra una vez', () => {
  const celebrated = { ...baseSnapshot(), celebrated: true };
  assert.deepEqual(collectDiaryEntries(baseSnapshot(), celebrated), [
    { kind: 'celebracion', text: '¡Llegó 2027! Celebración activada en DEL 27.' }
  ]);
  assert.deepEqual(collectDiaryEntries(celebrated, { ...celebrated }), []);
});

test('collectDiaryEntries: tolera snapshots ausentes', () => {
  assert.deepEqual(collectDiaryEntries(null, baseSnapshot()), []);
  assert.deepEqual(collectDiaryEntries(baseSnapshot(), undefined), []);
});
