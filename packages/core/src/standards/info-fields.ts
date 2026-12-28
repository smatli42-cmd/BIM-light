// Vlastní pole informací o projektu (V1) v převzetí nastavení: přenáší se jen jejich názvy, nikdy hodnoty. Páruje
// se podle názvu (v projektu je jedinečný); klíč „custom1“ mívá v každém projektu jiné pole, proto se odkazy
// v textech převzatých razítek přepíšou na klíč v cíli.
import type { DraftItem } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { infoFieldDef } from '../project-info/fields.ts';
import { infoOf, withCustom } from '../project-info/info.ts';
import type { InfoCustomField } from '../project-info/types.ts';

const FIELD = /\{([^{}]+)\}/g;

/** Vlastní pole zdroje s klíči, které mají nebo dostanou v cíli: klíč zdroje → pole v cíli. */
export function fieldPlan(target: Model, source: Model): Map<string, InfoCustomField> {
  const own = infoOf(target).custom;
  const taken = new Set(own.map((c) => c.key));
  const free = (key: string) => !taken.has(key) && !infoFieldDef(key);
  const plan = new Map<string, InfoCustomField>();
  for (const c of infoOf(source).custom) {
    const have = own.find((x) => x.label === c.label);
    let key = c.key;
    for (let i = 1; !have && !free(key); i++) key = `custom${i}`;
    taken.add(key);
    plan.set(c.key, have ?? { ...c, key });
  }
  return plan;
}

/** Definice polí cíle doplněné o `fields`, která ještě nemá. */
export function fieldsWith(target: Model, fields: readonly InfoCustomField[]): readonly InfoCustomField[] {
  const own = infoOf(target).custom;
  const fresh = fields.filter((f) => !own.some((c) => c.key === f.key));
  return fresh.length ? [...own, ...fresh] : own;
}

/** Vlastní pole projektu jako obecné nastavení; projekt bez nich nemá co nabídnout. */
export const customFieldsOf = (m: Model): readonly InfoCustomField[] | undefined =>
  infoOf(m).custom.length ? infoOf(m).custom : undefined;
export const withCustomFields = (m: Model, v: unknown): Model =>
  v === undefined ? m : withCustom(m, v as readonly InfoCustomField[]);

type InBlock = (d: DraftItem) => boolean;
const ofTitleBlock = (d: DraftItem): Id | null =>
  d.owner.kind === 'titleBlock' ? d.owner.titleBlockId : null;

/** Balíček, jehož razítka se na vlastní pole odkazují klíči cíle. */
export function withFieldKeys(pkg: Model, plan: ReadonlyMap<string, InfoCustomField>): Model {
  if ([...plan].every(([from, to]) => from === to.key)) return pkg;
  const renamed = (text: string) =>
    text.replace(FIELD, (all, key: string) => (plan.has(key) ? `{${plan.get(key)?.key}}` : all));
  const drafts = Object.entries(pkg.drafts).map(([id, d]): [Id, DraftItem] =>
    ofTitleBlock(d) && d.shape.kind === 'text'
      ? [id, { ...d, shape: { ...d.shape, text: renamed(d.shape.text) } }]
      : [id, d],
  );
  return { ...pkg, drafts: Object.fromEntries(drafts) };
}

/** Pole, která potřebují razítka `blocks` (id v modelu `m`). */
export function fieldsUsed(
  m: Model,
  blocks: ReadonlySet<Id>,
  plan: ReadonlyMap<string, InfoCustomField>,
): InfoCustomField[] {
  const mine: InBlock = (d) => blocks.has(ofTitleBlock(d) ?? '');
  const texts = Object.values(m.drafts)
    .filter(mine)
    .flatMap((d) => (d.shape.kind === 'text' ? [d.shape.text] : []));
  const keys = new Set(texts.flatMap((t) => [...t.matchAll(FIELD)].map((x) => x[1])));
  return [...plan.values()].filter((f) => keys.has(f.key));
}
