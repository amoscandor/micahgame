import { spendCoins } from './coinStore';

// Characters can evolve once for 1000 coins. An evolved ("Ultra") character has more
// health, does double damage, and can have its own look (Ultra Glooper has his own walk).
export const EVOLVE_COST = 1000;
export const ULTRA_HP_BONUS = 50;
export const ULTRA_DAMAGE = 2; // each bullet hits twice as hard

const KEY = 'fw-evolved-chars';

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch (_e) {
    return [];
  }
}

export function isEvolved(charKey: string): boolean {
  return load().includes(charKey);
}

// Spend the coins and evolve. Returns false if there aren't enough coins.
export function evolveCharacter(charKey: string): boolean {
  if (isEvolved(charKey)) return true;
  if (!spendCoins(EVOLVE_COST)) return false;
  const list = load();
  list.push(charKey);
  localStorage.setItem(KEY, JSON.stringify(list));
  return true;
}

// Ultra characters that have their own picture on character select (texture keys from BootScene).
const ULTRA_PORTRAITS: Record<string, string> = {
  'char-glooper': 'char-glooper-ultra',
  'char-bob': 'char-bob-ultra',
  'char-jef': 'char-jef-ultra',
  'char-suly': 'char-suly-ultra',
  'char-hoursey': 'char-hoursey-ultra',
  'char-eesu': 'char-eesu-ultra',
  'char-boxmonster': 'char-boxmonster-ultra',
};

// Which picture to show for a character: its Ultra picture once evolved, if it has one.
export function portraitKey(charKey: string): string {
  return isEvolved(charKey) && ULTRA_PORTRAITS[charKey] ? ULTRA_PORTRAITS[charKey] : charKey;
}

// What the evolved form is called. Mega Bob, Mega Suly, Mega Jeff and Super Horsey (the user named them); the rest are Ultra.
const EVOLVED_TITLES: Record<string, string> = { 'char-bob': 'Mega', 'char-suly': 'Mega', 'char-jef': 'Mega', 'char-hoursey': 'Super', 'char-eesu': 'Mega' };
export function evolvedTitle(charKey: string): string {
  return EVOLVED_TITLES[charKey] ?? 'Ultra';
}
export function ultraName(name: string, charKey: string): string {
  return evolvedTitle(charKey) + ' ' + name;
}
