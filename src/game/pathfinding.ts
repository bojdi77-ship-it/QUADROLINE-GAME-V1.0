import type { WaitingCohort } from './types';

export const INVALID_AIRPORT_ID = 65535;

export interface GraphEdge {
  to: number;
  weight: number;
  active: boolean;
}

export interface RoutingGraphInput {
  airportCount: number;
  adjacency: GraphEdge[][];
  congestionPenalties: Float32Array;
  closedFlags: Uint8Array;
  transferPenalty?: number;
}

interface HeapItem {
  node: number;
  cost: number;
}

class MinHeap {
  private items: HeapItem[] = [];

  get length(): number {
    return this.items.length;
  }

  push(node: number, cost: number): void {
    this.items.push({ node, cost });
    let idx = this.items.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[idx].cost >= this.items[parent].cost) break;
      const tmp = this.items[idx];
      this.items[idx] = this.items[parent];
      this.items[parent] = tmp;
      idx = parent;
    }
  }

  pop(): HeapItem {
    const root = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let parent = 0;
      const len = this.items.length;
      while (true) {
        const left = (parent << 1) + 1;
        if (left >= len) break;
        const right = left + 1;
        const smallest = right < len && this.items[right].cost < this.items[left].cost ? right : left;
        if (this.items[parent].cost <= this.items[smallest].cost) break;
        const tmp = this.items[parent];
        this.items[parent] = this.items[smallest];
        this.items[smallest] = tmp;
        parent = smallest;
      }
    }
    return root;
  }
}

/**
 * Computes the flat Next-Hop Routing Matrix [airportCount * airportCount]
 * using Multi-Source Dijkstra with a binary heap, congestion penalties, and transfer penalties.
 */
export function buildNextHopMatrix(input: RoutingGraphInput): Uint16Array {
  const n = input.airportCount;
  const transferPenalty = input.transferPenalty ?? 15;
  const matrix = new Uint16Array(n * n);
  matrix.fill(INVALID_AIRPORT_ID);

  const dist = new Float32Array(n);
  const firstHop = new Uint16Array(n);
  const visited = new Uint8Array(n);

  for (let src = 0; src < n; src++) {
    const rowOffset = src * n;
    if (input.closedFlags[src] !== 0) {
      continue;
    }

    dist.fill(Number.POSITIVE_INFINITY);
    firstHop.fill(INVALID_AIRPORT_ID);
    visited.fill(0);

    dist[src] = 0;
    firstHop[src] = src;

    const heap = new MinHeap();
    heap.push(src, 0);

    while (heap.length > 0) {
      const { node: u } = heap.pop();
      if (visited[u] !== 0) continue;
      visited[u] = 1;

      if (u !== src && input.closedFlags[u] !== 0) {
        continue;
      }

      const edges = input.adjacency[u];
      if (!edges) continue;

      const transitPenalty = u === src ? 0 : transferPenalty + input.congestionPenalties[u];

      for (let i = 0; i < edges.length; i++) {
        const edge = edges[i];
        if (!edge.active) continue;
        const v = edge.to;
        if (visited[v] !== 0 || input.closedFlags[v] !== 0) continue;

        const newDist = dist[u] + transitPenalty + edge.weight;
        if (newDist < dist[v]) {
          dist[v] = newDist;
          firstHop[v] = u === src ? v : firstHop[u];
          heap.push(v, newDist);
        }
      }
    }

    matrix.set(firstHop, rowOffset);
  }

  return matrix;
}

/**
 * O(1) Next-Hop assignment for waiting passenger cohorts whose graph cache is stale.
 */
export function assignCohortNextHops(
  currentAirportId: number,
  cohorts: WaitingCohort[],
  nextHopMatrix: Uint16Array,
  airportCount: number,
  currentGraphVersion: number
): void {
  const rowOffset = currentAirportId * airportCount;
  for (let i = 0; i < cohorts.length; i++) {
    const cohort = cohorts[i];
    if (cohort.cachedGraphVersion === currentGraphVersion) continue;

    if (
      currentAirportId < 0 ||
      currentAirportId >= airportCount ||
      cohort.destinationId < 0 ||
      cohort.destinationId >= airportCount
    ) {
      cohort.nextHopId = INVALID_AIRPORT_ID;
    } else {
      cohort.nextHopId = nextHopMatrix[rowOffset + cohort.destinationId];
    }
    cohort.cachedGraphVersion = currentGraphVersion;
  }
}

/**
 * Reconstructs the full transit hop sequence from currentAirportId to destinationId for UI inspection.
 */
export function traceRoutePath(
  nextHopMatrix: Uint16Array,
  airportCount: number,
  fromId: number,
  toId: number,
  maxHops = 10
): number[] {
  if (fromId < 0 || fromId >= airportCount || toId < 0 || toId >= airportCount) return [];
  if (fromId === toId) return [fromId];

  const path: number[] = [fromId];
  let curr = fromId;
  for (let step = 0; step < maxHops; step++) {
    const next = nextHopMatrix[curr * airportCount + toId];
    if (next === INVALID_AIRPORT_ID || next === curr) {
      return [];
    }
    path.push(next);
    if (next === toId) return path;
    curr = next;
  }
  return [];
}
