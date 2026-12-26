// Zadání nového dílu pro AI (maketa menu nábytku 5, „Nechat AI vymodelovat“): k čemu díl bude, popis a míry; program z nich
// složí větu, kterou uživatel vloží do okna AI připojeného k programu. Díl, který pak v projektu přibude nebo se změní,
// stránka sama ukáže. Jen stav rozhraní.
import type { Id, Model } from '@bim-light/core';
import type { Session } from './session.ts';

export const PART_USES = ['podnoz', 'noha', 'uchytka', 'calouneni', 'ozdoba', 'podpera'] as const;
export type PartUse = (typeof PART_USES)[number];

export interface PartBrief {
  readonly use: PartUse;
  readonly text: string;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  /** Šablony v projektu při zkopírování zadání (id → otisk); null = zadání se ještě nekopírovalo. */
  readonly known: ReadonlyMap<Id, unknown> | null;
}

const FIRST: PartBrief = { use: 'ozdoba', text: '', width: 160, height: 160, depth: 12, known: null };
const briefs = new WeakMap<Session, PartBrief>();

export const partBrief = (s: Session): PartBrief => briefs.get(s) ?? FIRST;
export function setPartBrief(s: Session, p: Partial<PartBrief>) {
  briefs.set(s, { ...partBrief(s), ...p });
  s.changed();
}

/** Zapamatuje si, co v knihovně už bylo. */
export const waitForPart = (s: Session) =>
  setPartBrief(s, { known: new Map(Object.values(s.model.itemTemplates).map((t) => [t.id, t])) });

/** Díl, který od zkopírování zadání přibyl nebo ho AI upravila. */
export function newPartOf(m: Model, b: PartBrief): Id | null {
  if (!b.known) return null;
  return Object.values(m.itemTemplates).find((t) => b.known?.get(t.id) !== t)?.id ?? null;
}

/** Jak AI díl uložit, aby ho program nabídl na správném místě. */
const HOW: Readonly<Record<PartUse, string>> = {
  podnoz: 'podnož stolu, skříně nebo lavice (mounts ["tableBase"], function "hardware")',
  noha: 'noha nábytku (mounts ["leg"], function "hardware"; kresli ji jako levou přední, program ostatní zrcadlí a převezme míru výška)',
  uchytka: 'úchytka na čelo (mounts ["front"], function "hardware")',
  calouneni: 'čalouněný panel (mounts ["upholstery"])',
  ozdoba:
    'ozdobný díl na plochu desky (samostatný předmět, bez mounts, function "hardware"; zadní stranou k desce)',
  podpera: 'podpěra police (mounts ["shelfSupport"], function "hardware")',
};

/** Celé zadání pro AI. */
export const briefText = (b: PartBrief): string =>
  [
    `V otevřeném projektu programu BIM-light vymodeluj díl nábytku: ${HOW[b.use]}.`,
    `Popis: ${b.text.trim()}`,
    `Míry: šířka ${b.width}, výška ${b.height}, hloubka ${b.depth} mm.`,
    'Ulož ho jako vlastní šablonu příkazem itemTemplate.create s mírami, které půjdou měnit. ' +
      'Do projektu ho nevkládej, umístím ho rukou.',
  ].join('\n');

export const changeText = (name: string, id: Id, text: string): string =>
  [
    `V otevřeném projektu programu BIM-light uprav vlastní šablonu „${name}“ (id ${id}) příkazem itemTemplate.update.`,
    `Co změnit: ${text.trim()}`,
    'Míry, které v šabloně jsou, zachovej.',
  ].join('\n');
