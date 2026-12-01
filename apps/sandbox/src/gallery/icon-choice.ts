// Volba podoby BIM ikon v galerii ikon (#ikony, připomínka uživatele 2026-12-01): u každé ikony dnes / A / B / C
// / vlastní SVG s poznámkou. Je to nastavení aplikace jednoho uživatele, ne data projektu: pamatuje se jen
// v prohlížeči přes platform/stored.ts (základ 35a). Souhrn se kopíruje do chatu koordinátorovi.
import type { IconName } from '../ui/icons/paths.ts';
import { ICON_PROPOSALS } from '../ui/icons/variants.ts';
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';

/** Volba u jedné ikony: 'dnes', klíč varianty ('A', 'B', 'C') nebo 'vlastni'. */
export type IconPick = string;

export interface IconChoice {
  readonly picks: Readonly<Record<string, IconPick>>;
  /** Vložené SVG vlastní varianty (text, jak ho uživatel vložil). */
  readonly custom: Readonly<Record<string, string>>;
  readonly notes: Readonly<Record<string, string>>;
}

export const EMPTY_CHOICE: IconChoice = { picks: {}, custom: {}, notes: {} };

/** Další BIM ikony z docs/navrh-ikon.md: zatím jen dnes / vlastní (krok 5 zadání koordinátora). */
export const OTHER_BIM_ICONS: readonly [IconName, string][] = [
  ['wall', 'Stěna'],
  ['window', 'Okno'],
  ['door', 'Dveře'],
  ['opening', 'Otvor'],
  ['roof', 'Střecha'],
  ['section', 'Řez'],
  ['elevation', 'Pohled'],
  ['dimension', 'Kóta'],
  ['angle', 'Úhel'],
  ['level-dim', 'Výšková kóta'],
  ['comp-tag', 'Popis skladby'],
  ['bulb', 'Elektro'],
];

const strings = (x: unknown): Record<string, string> => {
  const o = plainObject(x) ?? {};
  return Object.fromEntries(Object.entries(o).filter((e): e is [string, string] => typeof e[1] === 'string'));
};

export const ICON_CHOICE_STORED: StoredSpec<IconChoice> = {
  key: 'bim-light.icon-choice',
  version: 1,
  fallback: () => EMPTY_CHOICE,
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    return { picks: strings(o['picks']), custom: strings(o['custom']), notes: strings(o['notes']) };
  },
};

export const loadIconChoice = (): IconChoice => readStored(ICON_CHOICE_STORED);
export const saveIconChoice = (c: IconChoice) => writeStored(ICON_CHOICE_STORED, c);

/** Nová volba s jednou změnou (pick / custom / note u ikony); prázdný text položku smaže. */
export function withEntry(c: IconChoice, part: keyof IconChoice, icon: string, value: string): IconChoice {
  const next = Object.fromEntries(Object.entries(c[part]).filter(([k]) => k !== icon));
  if (value) next[icon] = value;
  return { ...c, [part]: next };
}

const title = (icon: string): string =>
  ICON_PROPOSALS.find((p) => p.icon === icon)?.title ??
  OTHER_BIM_ICONS.find(([n]) => n === icon)?.[1] ??
  icon;

const pickLabel = (p: IconPick) => (p === 'vlastni' ? 'vlastní' : p);

/** Text „Moje volba: …“ k vložení do chatu, i s SVG vlastních variant a poznámkami. */
export function choiceSummary(c: IconChoice): string {
  const order = [
    ...ICON_PROPOSALS.map((p) => p.icon as string),
    ...OTHER_BIM_ICONS.map(([n]) => n as string),
  ];
  const picked = order.filter((i) => c.picks[i]);
  const head = picked.length
    ? `Moje volba ikon: ${picked.map((i) => `${title(i)} ${pickLabel(c.picks[i] ?? '')}`).join(', ')}`
    : 'Moje volba ikon: zatím nic nevybráno';
  const lines = [head];
  for (const i of order) {
    const note = c.notes[i];
    const svg = c.picks[i] === 'vlastni' ? c.custom[i] : undefined;
    if (!note && !svg) continue;
    lines.push('', `${title(i)} (${i}):`);
    if (note) lines.push(`Poznámka: ${note}`);
    if (svg) lines.push('Vlastní SVG:', svg.trim());
  }
  return lines.join('\n');
}
