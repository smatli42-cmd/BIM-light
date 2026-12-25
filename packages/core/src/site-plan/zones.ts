// Ochranná pásma vedení (navrh-situace 4.3): hodnoty jsou data s odkazem na předpis. Ověřeno 25. 12. 2026 v úplném znění
// (docs/STAV-situace.md). Pásmo se kreslí jen kolem vedení nakresleného v programu, jen u něj je poloha známá.
import type { NetworkLayer, SiteUtility } from '../terrain/types.ts';

const POWER = 'zák. 458/2000 Sb. § 46';
const GAS = 'zák. 458/2000 Sb. § 68';
const PIPE = 'zák. 274/2001 Sb. § 23 odst. 3';

export interface ZoneRule {
  readonly key: string;
  readonly kind: NetworkLayer;
  readonly label: string;
  /** Na každou stranu (m); 0 = pásmo nemá, null = pevná hodnota není. */
  readonly side: number | null;
  readonly law: string;
  /** Co v předpisu není ověřené: platnost pro přípojku, nebo číslo odstavce (vždy). */
  readonly unverified?: 'connection' | 'always';
}

/** První řádek druhu platí, dokud uživatel nevybere jiný. */
export const ZONE_RULES: readonly ZoneRule[] = [
  { key: 'power-ground', kind: 'power', label: 'v zemi do 110 kV', side: 1, law: `${POWER} odst. 5`, unverified: 'connection' },
  { key: 'power-ground-high', kind: 'power', label: 'v zemi nad 110 kV', side: 3, law: `${POWER} odst. 5`, unverified: 'connection' },
  { key: 'power-air-low', kind: 'power', label: 'nadzemní do 1 kV', side: 0, law: `${POWER} odst. 3`, unverified: 'connection' },
  { key: 'power-air-35', kind: 'power', label: 'nadzemní 1–35 kV, holé vodiče', side: 7, law: `${POWER} odst. 3`, unverified: 'connection' },
  { key: 'power-air-35-insulated', kind: 'power', label: 'nadzemní 1–35 kV, izolované', side: 2, law: `${POWER} odst. 3`, unverified: 'connection' },
  { key: 'power-air-35-cable', kind: 'power', label: 'nadzemní 1–35 kV, závěsný kabel', side: 1, law: `${POWER} odst. 3`, unverified: 'connection' },
  { key: 'power-air-110', kind: 'power', label: 'nadzemní 35–110 kV, holé vodiče', side: 12, law: `${POWER} odst. 3`, unverified: 'connection' },
  { key: 'power-air-110-insulated', kind: 'power', label: 'nadzemní 35–110 kV, izolované', side: 5, law: `${POWER} odst. 3`, unverified: 'connection' },
  { key: 'gas-town', kind: 'gas', label: 'do 4 bar v zastavěném území', side: 1, law: `${GAS} odst. 2`, unverified: 'always' },
  { key: 'gas-out', kind: 'gas', label: 'do 4 bar mimo zastavěné území', side: 2, law: `${GAS} odst. 2`, unverified: 'always' },
  { key: 'gas-mid', kind: 'gas', label: '4 až 40 bar', side: 2, law: `${GAS} odst. 2`, unverified: 'always' },
  { key: 'gas-high', kind: 'gas', label: 'nad 40 bar', side: 4, law: `${GAS} odst. 2`, unverified: 'always' },
  { key: 'heat', kind: 'heat', label: 'teplovod', side: 2.5, law: 'zák. 458/2000 Sb. § 87 odst. 2', unverified: 'connection' },
  { key: 'telecom-ground', kind: 'telecom', label: 'v zemi', side: 0.5, law: 'zák. 127/2005 Sb. § 102 odst. 2' },
  { key: 'telecom-air', kind: 'telecom', label: 'nadzemní', side: null, law: 'zák. 127/2005 Sb. § 102 odst. 5' },
]; // prettier-ignore

/** Vodovod a kanalizace: pásmo podle průměru (mm) a hloubky dna (m). */
export const PIPE_ZONE = { side: 1.5, bigDn: 500, bigSide: 2.5, deepDn: 200, deep: 2.5, extra: 1 } as const;

export const zoneRules = (kind: NetworkLayer): readonly ZoneRule[] =>
  ZONE_RULES.filter((r) => r.kind === kind);

export interface Zone {
  /** Na každou stranu (m); 0 = pásmo nemá, null = pevná hodnota není. */
  readonly side: number | null;
  /** Předpis, nebo „zadáno ručně“. */
  readonly law: string;
  /** Předpis pro tuto hodnotu není celý ověřený. */
  readonly unverified?: true;
  /** Co k hodnotě patří říct. */
  readonly note?: string;
}

const PIPE_NOTE = 'Zákon ho určuje jen řadu a stoce, u přípojky je vzaté stejné.';

/** Ochranné pásmo vedení podle předpisu, nebo ručně zadané. */
export function zoneOf(u: Pick<SiteUtility, 'kind' | 'purpose' | 'dn' | 'depth' | 'zoneKey' | 'zone'>): Zone {
  if (u.zone !== undefined) return { side: u.zone, law: 'zadáno ručně' };
  if (u.kind === 'water' || u.kind === 'sewer') {
    const { dn = 0, depth = 0 } = u;
    const base = dn > PIPE_ZONE.bigDn ? PIPE_ZONE.bigSide : PIPE_ZONE.side;
    const side = base + (dn > PIPE_ZONE.deepDn && depth > PIPE_ZONE.deep ? PIPE_ZONE.extra : 0);
    return { side, law: PIPE, ...(u.purpose === 'connection' && { note: PIPE_NOTE }) };
  }
  const list = zoneRules(u.kind);
  const { side, law, unverified } = (list.find((r) => r.key === u.zoneKey) ?? list[0]) as ZoneRule;
  const open = unverified === 'always' || (unverified === 'connection' && u.purpose === 'connection');
  return {
    side,
    law,
    ...(open && { unverified: true as const }),
    ...(side === null && { note: 'Pevná hodnota není, určí ho rozhodnutí stavebního úřadu.' }),
    ...(side === 0 && { note: 'Vedení do 1 kV nad zemí ochranné pásmo nemá.' }),
  };
}

/** Šířka pásu od osy vedení na každou stranu (m): pásmo se měří od líce potrubí; bez pásma 0. */
export function bandHalf(u: Parameters<typeof zoneOf>[0]): number {
  const { side } = zoneOf(u);
  return side ? side + (u.dn ?? 0) / 2000 : 0;
}
