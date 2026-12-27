import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  extractArchiveIdentifier,
  extractYoutubeId,
  isValidYoutubeId,
  parseVideoLink,
  validArchiveIdentifier
} from '../js/utils.js';

const YOUTUBE_ID = 'dQw4w9WgXcQ';

test('YouTube: acepta identificadores de 11 caracteres y recorta espacios externos', () => {
  assert.equal(isValidYoutubeId(YOUTUBE_ID), true);
  assert.equal(isValidYoutubeId('abcDEF123_-'), true);
  assert.equal(extractYoutubeId(`  ${YOUTUBE_ID}  `), YOUTUBE_ID);
});

test('YouTube: rechaza longitudes incorrectas, espacios internos y tipos no textuales', () => {
  assert.equal(isValidYoutubeId('dQw4w9WgXc'), false);
  assert.equal(isValidYoutubeId(`${YOUTUBE_ID}x`), false);
  assert.equal(isValidYoutubeId('dQw4 w9WgXc'), false);
  assert.equal(isValidYoutubeId(null), false);
  assert.equal(extractYoutubeId('dQw4 w9WgXc'), null);
});

test('YouTube: extrae el ID desde URLs habituales', () => {
  assert.equal(extractYoutubeId(`https://www.youtube.com/watch?v=${YOUTUBE_ID}`), YOUTUBE_ID);
  assert.equal(extractYoutubeId(`https://youtu.be/${YOUTUBE_ID}?t=10`), YOUTUBE_ID);
  assert.equal(extractYoutubeId(`https://www.youtube.com/shorts/${YOUTUBE_ID}`), YOUTUBE_ID);
  assert.equal(extractYoutubeId(`https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}`), YOUTUBE_ID);
});

test('YouTube: rechaza hosts no admitidos, credenciales y puertos explícitos', () => {
  assert.equal(extractYoutubeId(`https://vimeo.com/${YOUTUBE_ID}`), null);
  assert.equal(extractYoutubeId(`https://user:pass@www.youtube.com/watch?v=${YOUTUBE_ID}`), null);
  assert.equal(extractYoutubeId(`https://www.youtube.com:8443/watch?v=${YOUTUBE_ID}`), null);
});

test('Archive: acepta identificadores válidos, incluido el límite de 200 caracteres', () => {
  assert.equal(validArchiveIdentifier('BigBuckBunny'), true);
  assert.equal(validArchiveIdentifier('night_of_the_living_dead'), true);
  assert.equal(validArchiveIdentifier('a'), true);
  assert.equal(validArchiveIdentifier('a'.repeat(200)), true);
});

test('Archive: rechaza espacios, barras, extremos inválidos y textos demasiado largos', () => {
  assert.equal(validArchiveIdentifier(''), false);
  assert.equal(validArchiveIdentifier('-BigBuckBunny'), false);
  assert.equal(validArchiveIdentifier('BigBuckBunny-'), false);
  assert.equal(validArchiveIdentifier('Big Buck Bunny'), false);
  assert.equal(validArchiveIdentifier('a/b'), false);
  assert.equal(validArchiveIdentifier('a'.repeat(201)), false);
  assert.equal(validArchiveIdentifier(null), false);
});

test('Archive: extrae el identificador desde URLs completas de details y embed', () => {
  assert.equal(extractArchiveIdentifier('https://archive.org/details/BigBuckBunny'), 'BigBuckBunny');
  assert.equal(extractArchiveIdentifier('https://www.archive.org/embed/BigBuckBunny/'), 'BigBuckBunny');
});

test('Archive: rechaza rutas, hosts y credenciales no admitidos', () => {
  assert.equal(extractArchiveIdentifier('https://archive.org/advancedsearch.php?q=BigBuckBunny'), null);
  assert.equal(extractArchiveIdentifier('https://example.com/details/BigBuckBunny'), null);
  assert.equal(extractArchiveIdentifier('https://user:pass@archive.org/details/BigBuckBunny'), null);
});

test('parseVideoLink: reconoce YouTube y Archive y rechaza otros enlaces', () => {
  assert.deepEqual(parseVideoLink(`https://youtu.be/${YOUTUBE_ID}`), {
    provider: 'youtube',
    id: YOUTUBE_ID
  });
  assert.deepEqual(parseVideoLink(`https://www.youtube.com/watch?v=${YOUTUBE_ID}`), {
    provider: 'youtube',
    id: YOUTUBE_ID
  });
  assert.deepEqual(parseVideoLink('https://archive.org/details/night_of_the_living_dead'), {
    provider: 'archive',
    id: 'night_of_the_living_dead'
  });
  assert.equal(parseVideoLink('https://example.com/foo'), null);
});
