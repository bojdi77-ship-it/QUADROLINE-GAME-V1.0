import type { User } from 'firebase/auth';
import {
  Bytes,
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { ScenarioId } from '../game/types';
import { OperationType, db, handleFirestoreError } from './client';

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface CloudSaveSummary {
  slotId: string;
  slotName: string;
  scenario: ScenarioId;
  dateLabel: string;
  gameDay: number;
  money: number;
  unlockedCountriesCount: number;
  activeRoutesCount: number;
  totalPassengersServed: number;
  updatedAtMs: number;
}

export interface SaveCloudSlotInput {
  slotId: string;
  slotName: string;
  scenario: ScenarioId;
  dateLabel: string;
  gameDay: number;
  money: number;
  unlockedCountriesCount: number;
  activeRoutesCount: number;
  totalPassengersServed: number;
  binaryPayload: Uint8Array;
}

function assertValidId(value: string, label: string): string {
  if (!value || value.length > 128 || !ID_PATTERN.test(value)) {
    throw new Error(`Некорректный идентификатор (${label}).`);
  }
  return value;
}

function clampString(value: string | null | undefined, maxLen: number, fallback = ''): string {
  const str = (value ?? fallback).trim();
  return str.slice(0, maxLen);
}

function sanitizeScenario(scenario: string): ScenarioId {
  if (scenario === 'crimea_hub' || scenario === 'sandbox') return scenario;
  return 'standard_2013';
}

export async function upsertUserProfile(user: User, lastScenario: ScenarioId): Promise<void> {
  const uid = assertValidId(user.uid, 'uid');
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const displayName = clampString(user.displayName, 120, 'Диспетчер');
  const email = clampString(user.email, 200, '');
  const photoURL = clampString(user.photoURL, 500, '');
  const validScenario = sanitizeScenario(lastScenario);

  if (!existingSnap.exists()) {
    try {
      await setDoc(ref, {
        uid,
        displayName,
        email,
        photoURL,
        lastScenario: validScenario,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else {
    try {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        lastScenario: validScenario,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }
}

export async function listCloudSaves(uidRaw: string): Promise<CloudSaveSummary[]> {
  const uid = assertValidId(uidRaw, 'uid');
  const colPath = `users/${uid}/saves`;

  try {
    const q = query(collection(db, 'users', uid, 'saves'), where('ownerId', '==', uid), limit(10));
    const snap = await getDocs(q);
    const items: CloudSaveSummary[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      const updated = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();
      return {
        slotId: docSnap.id,
        slotName: typeof data.slotName === 'string' ? data.slotName : docSnap.id,
        scenario: sanitizeScenario(String(data.scenario ?? 'standard_2013')),
        dateLabel: typeof data.dateLabel === 'string' ? data.dateLabel : '1 июня 2013',
        gameDay: typeof data.gameDay === 'number' ? data.gameDay : 0,
        money: typeof data.money === 'number' ? data.money : 0,
        unlockedCountriesCount: typeof data.unlockedCountriesCount === 'number' ? data.unlockedCountriesCount : 0,
        activeRoutesCount: typeof data.activeRoutesCount === 'number' ? data.activeRoutesCount : 0,
        totalPassengersServed: typeof data.totalPassengersServed === 'number' ? data.totalPassengersServed : 0,
        updatedAtMs: updated,
      };
    });
    items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudSlot(uidRaw: string, input: SaveCloudSlotInput): Promise<void> {
  const uid = assertValidId(uidRaw, 'uid');
  const slotId = assertValidId(input.slotId, 'saveId');

  if (input.binaryPayload.byteLength < 24 || input.binaryPayload.byteLength > 524288) {
    throw new Error('Размер файла сохранения выходит за допустимые пределы Firestore (24 Б — 512 КБ).');
  }

  const savePath = `users/${uid}/saves/${slotId}`;
  const ref = doc(db, 'users', uid, 'saves', slotId);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }

  const slotName = clampString(input.slotName, 80, 'Сохранение') || 'Сохранение';
  const scenario = sanitizeScenario(input.scenario);
  const dateLabel = clampString(input.dateLabel, 40, '1 июня 2013') || '1 июня 2013';
  const gameDay = Math.max(0, Number.isFinite(input.gameDay) ? input.gameDay : 0);
  const money = Math.round(Number.isFinite(input.money) ? input.money : 0);
  const unlockedCountriesCount = Math.min(300, Math.max(0, Math.round(input.unlockedCountriesCount)));
  const activeRoutesCount = Math.min(10000, Math.max(0, Math.round(input.activeRoutesCount)));
  const totalPassengersServed = Math.max(0, Math.round(input.totalPassengersServed));
  const payload = Bytes.fromUint8Array(input.binaryPayload);

  if (!existingSnap.exists()) {
    try {
      await setDoc(ref, {
        ownerId: uid,
        slotName,
        scenario,
        dateLabel,
        gameDay,
        money,
        unlockedCountriesCount,
        activeRoutesCount,
        totalPassengersServed,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, savePath);
    }
  } else {
    try {
      await updateDoc(ref, {
        slotName,
        scenario,
        dateLabel,
        gameDay,
        money,
        unlockedCountriesCount,
        activeRoutesCount,
        totalPassengersServed,
        payload,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, savePath);
    }
  }
}

export async function loadCloudSlot(
  uidRaw: string,
  slotIdRaw: string
): Promise<{ summary: CloudSaveSummary; binaryPayload: Uint8Array }> {
  const uid = assertValidId(uidRaw, 'uid');
  const slotId = assertValidId(slotIdRaw, 'saveId');
  const savePath = `users/${uid}/saves/${slotId}`;
  const ref = doc(db, 'users', uid, 'saves', slotId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Облачное сохранение не найдено.');
    }
    const data = snap.data();
    const rawPayload = data.payload;
    if (!(rawPayload instanceof Bytes)) {
      throw new Error('Неверный формат бинарных данных в облаке.');
    }
    const updated = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();
    return {
      summary: {
        slotId: snap.id,
        slotName: typeof data.slotName === 'string' ? data.slotName : snap.id,
        scenario: sanitizeScenario(String(data.scenario ?? 'standard_2013')),
        dateLabel: typeof data.dateLabel === 'string' ? data.dateLabel : '1 июня 2013',
        gameDay: typeof data.gameDay === 'number' ? data.gameDay : 0,
        money: typeof data.money === 'number' ? data.money : 0,
        unlockedCountriesCount: typeof data.unlockedCountriesCount === 'number' ? data.unlockedCountriesCount : 0,
        activeRoutesCount: typeof data.activeRoutesCount === 'number' ? data.activeRoutesCount : 0,
        totalPassengersServed: typeof data.totalPassengersServed === 'number' ? data.totalPassengersServed : 0,
        updatedAtMs: updated,
      },
      binaryPayload: rawPayload.toUint8Array(),
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('не найдено') || error.message.includes('Неверный формат'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, savePath);
  }
}

export async function deleteCloudSlot(uidRaw: string, slotIdRaw: string): Promise<void> {
  const uid = assertValidId(uidRaw, 'uid');
  const slotId = assertValidId(slotIdRaw, 'saveId');
  const savePath = `users/${uid}/saves/${slotId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'saves', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, savePath);
  }
}
