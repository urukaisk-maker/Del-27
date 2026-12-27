import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shouldPersistCelebrated2027 } from '../js/utils.js';

// Solo se prueba la lógica pura: celebrateArrival(true) en js/app.js es la
// ruta de "Simular llegada" y nunca debe persistir yaCelebrado2027; la
// llegada real solo persiste la primera vez. La escritura en localStorage
// requiere navegador y queda fuera de node --test (verificación manual).
test('"Simular llegada" nunca persiste la marca', () => {
  assert.equal(shouldPersistCelebrated2027({ simulated: true, alreadyCelebrated: false }), false);
  assert.equal(shouldPersistCelebrated2027({ simulated: true, alreadyCelebrated: true }), false);
});

test('la llegada real persiste solo si aún no se había celebrado', () => {
  assert.equal(shouldPersistCelebrated2027({ simulated: false, alreadyCelebrated: false }), true);
  assert.equal(shouldPersistCelebrated2027({ simulated: false, alreadyCelebrated: true }), false);
});

test('sin argumentos, la llegada real sin celebrar persiste', () => {
  assert.equal(shouldPersistCelebrated2027(), true);
  assert.equal(shouldPersistCelebrated2027({}), true);
});
