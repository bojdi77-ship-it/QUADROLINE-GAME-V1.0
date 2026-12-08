const EXPECTED_HASH_1 = 3127171379;
const EXPECTED_HASH_2 = 1025951470;

export function verifyAdminPasscode(input: string): boolean {
  const normalized = input.trim();
  if (!normalized || normalized.length > 32) return false;

  const salted = `GAD2013_ADMIN_GATE:${normalized}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < salted.length; i++) {
    const c = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i * 17), 0x85ebca6b) >>> 0;
  }
  return h1 === EXPECTED_HASH_1 && h2 === EXPECTED_HASH_2;
}
