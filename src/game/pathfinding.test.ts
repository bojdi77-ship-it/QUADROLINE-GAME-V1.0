import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignCohortNextHops,
  buildNextHopMatrix,
  INVALID_AIRPORT_ID,
  traceRoutePath,
  type GraphEdge,
} from './pathfinding';
import type { WaitingCohort } from './types';

test('buildNextHopMatrix routes direct and multi-hop transit flights accurately', () => {
  // Graph: 0 (SIP) --(10)--> 1 (IST) --(12)--> 2 (FRA) --(20)--> 3 (JFK)
  const n = 4;
  const adjacency: GraphEdge[][] = [
    [{ to: 1, weight: 10, active: true }],
    [
      { to: 0, weight: 10, active: true },
      { to: 2, weight: 12, active: true },
    ],
    [
      { to: 1, weight: 12, active: true },
      { to: 3, weight: 20, active: true },
    ],
    [{ to: 2, weight: 20, active: true }],
  ];

  const matrix = buildNextHopMatrix({
    airportCount: n,
    adjacency,
    congestionPenalties: new Float32Array(n),
    closedFlags: new Uint8Array(n),
    transferPenalty: 10,
  });

  // 0 -> 3 must go via 1 -> 2 -> 3
  assert.equal(matrix[0 * n + 3], 1);
  assert.equal(matrix[1 * n + 3], 2);
  assert.deepEqual(traceRoutePath(matrix, n, 0, 3), [0, 1, 2, 3]);
});

test('buildNextHopMatrix bypasses closed hub and congested hub when alternative exists', () => {
  // 0 -> 1 -> 3 (fast, cost 10+10), 0 -> 2 -> 3 (cost 15+15)
  const n = 4;
  const adjacency: GraphEdge[][] = [
    [
      { to: 1, weight: 10, active: true },
      { to: 2, weight: 15, active: true },
    ],
    [{ to: 3, weight: 10, active: true }],
    [{ to: 3, weight: 15, active: true }],
    [],
  ];

  // Case A: Closed hub 1 forces routing through 2
  const closed = new Uint8Array([0, 1, 0, 0]);
  const mClosed = buildNextHopMatrix({
    airportCount: n,
    adjacency,
    congestionPenalties: new Float32Array(n),
    closedFlags: closed,
    transferPenalty: 10,
  });
  assert.equal(mClosed[0 * n + 3], 2);

  // Case B: Huge congestion penalty at hub 1 forces routing through 2
  const penalties = new Float32Array([0, 80, 0, 0]);
  const mCongested = buildNextHopMatrix({
    airportCount: n,
    adjacency,
    congestionPenalties: penalties,
    closedFlags: new Uint8Array(n),
    transferPenalty: 10,
  });
  assert.equal(mCongested[0 * n + 3], 2);
});

test('assignCohortNextHops updates only stale cohorts in O(1)', () => {
  const n = 3;
  const matrix = new Uint16Array([
    0, 1, 1,
    0, 1, 2,
    1, 1, 2,
  ]);
  const cohorts: WaitingCohort[] = [
    { destinationId: 2, nextHopId: INVALID_AIRPORT_ID, count: 15, minPatience: 30, cachedGraphVersion: 1 },
    { destinationId: 1, nextHopId: 2, count: 10, minPatience: 30, cachedGraphVersion: 2 },
  ];

  assignCohortNextHops(0, cohorts, matrix, n, 2);
  assert.equal(cohorts[0].nextHopId, 1);
  assert.equal(cohorts[0].cachedGraphVersion, 2);
  // Cohort 1 already had version 2, so it was skipped
  assert.equal(cohorts[1].nextHopId, 2);
});
