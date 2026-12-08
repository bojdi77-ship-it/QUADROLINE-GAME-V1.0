import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlternatingOrder,
  getNextOrderPosition,
  SOUNDTRACK_PLAYLIST,
} from './music';

test('soundtrack includes all 4 user-provided tracks with valid local asset paths', () => {
  assert.equal(SOUNDTRACK_PLAYLIST.length, 4);
  const paths = new Set(SOUNDTRACK_PLAYLIST.map((t) => t.src));
  assert.equal(paths.size, 4);
  for (const track of SOUNDTRACK_PLAYLIST) {
    assert.ok(track.src.startsWith('/assets/aistudio/'));
    assert.ok(track.src.endsWith('.mp3'));
  }
});

test('alternating track order visits every track before repeating without adjacent duplicates', () => {
  const order = buildAlternatingOrder(SOUNDTRACK_PLAYLIST.length, 20130601);
  assert.equal(order.length, SOUNDTRACK_PLAYLIST.length);
  assert.equal(new Set(order).size, SOUNDTRACK_PLAYLIST.length);

  let pos = 0;
  const visited: number[] = [order[pos]];
  for (let i = 1; i < order.length; i++) {
    pos = getNextOrderPosition(pos, order.length);
    const trackIdx = order[pos];
    assert.notEqual(trackIdx, visited[visited.length - 1]);
    visited.push(trackIdx);
  }
  assert.equal(new Set(visited).size, SOUNDTRACK_PLAYLIST.length);
  // Wrapping back to start also never repeats the last track
  const wrapped = order[getNextOrderPosition(pos, order.length)];
  assert.notEqual(wrapped, visited[visited.length - 1]);
});
