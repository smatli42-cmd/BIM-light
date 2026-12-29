// Odkazy prvků balíčku na prvky, které se nekopírují (docs/STAV-kopie-mezi-projekty.md, Rozhodl Code). Stejná
// pravidla jako kopie na jiné podlaží (revize 50-1): kóta a popis bez svých prvků se vynechají, prvek bez
// nositele (okno bez stěny, zábradlí bez schodiště) příkaz odmítne, vršek k desce mimo výběr se změní na pevnou
// výšku, volitelná vazba (umístění trámu, napojení na střechu, vetknutí schodiště) se zruší.
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { IntegrityIssue } from '../integrity/types.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { carrierIdsOf, itemOf, kindName, type ModelItem } from '../rules/items.ts';
import { bindingOf, CARRIER } from '../transform/storey-copy.ts';
import { keysOf, OPTIONAL, setPath, withoutEdgeLinks, withoutLink } from '../transform/storey-relink.ts';

type Rec = Record<string, unknown>;

/** Výška prvku (vršek − spodek) ve zdrojovém modelu: náhrada vršku k desce, která se nekopíruje. */
function span(source: Model, id: Id): number {
  const it = itemOf(source, id);
  const h = it && bindingOf(it);
  if (!h) return 0;
  const r = resolveHeight(source, h);
  return r.top - r.bottom;
}

function carrierFail(source: Model, it: ModelItem, carrierId: Id): never {
  const carrier = itemOf(source, carrierId);
  const [withWhat, what] = (carrier && CARRIER[carrier.kind]) ?? ['s prvkem, na kterém leží', 'ten prvek'];
  fail(
    'invalid',
    `${kindName(it.kind)[0]} se do jiného projektu kopíruje jen ${withWhat} – vyber i ${what}.`,
  );
}

/** Nese balíček střechu vikýře? */
const hasRoofOf = (packed: Model, source: Model, dormerId: Id): boolean =>
  Object.keys(packed.elements).some((id) => {
    const e = source.elements[id];
    return e?.category === 'roof' && e.generator?.generatorId === dormerId;
  });

/**
 * Záznam prvku `it` bez odkazů `issues` na prvky mimo balíček; null = prvek se vynechá (anotace bez svých
 * prvků). Odkaz, který zrušit nejde, příkaz odmítne.
 */
export function detached(
  source: Model,
  it: ModelItem,
  issues: readonly IntegrityIssue[],
  packed: Model,
): ModelItem['record'] | null {
  if (rulesFor(it.kind).annotation) return null;
  // Přerušení nadezdívky pod vikýřem smysl nemá, nejde-li s ní i střecha vikýře (jinak by čelo stálo v celé zdi).
  const dormerId = issues.find((i) => i.field === 'generator.generatorId')?.target?.id;
  if (it.kind === 'opening' && dormerId && !hasRoofOf(packed, source, dormerId)) return null;
  const original = itemOf(source, it.id) ?? it;
  let rec = it.record as unknown as Rec;
  const edgeFields: string[] = [];
  for (const i of issues) {
    const target = i.target?.id ?? '';
    if (carrierIdsOf(original).includes(target)) carrierFail(source, original, target);
    const keys = keysOf(i.field);
    if (keys.at(-2) === 'top' && keys.at(-1) === 'slabId') {
      rec = setPath(rec, keys.slice(0, -1), { kind: 'height', value: span(source, it.id) }) as Rec;
    } else if (keys[0] === 'edges') {
      edgeFields.push(i.field);
    } else if (OPTIONAL.has(keys[0] ?? '')) {
      rec = withoutLink(rec, keys[0] as string, i.field);
    } else {
      fail(
        'invalid',
        `${kindName(it.kind)[0]} je navázán na prvek, který se nekopíruje (pole ${i.field}) – vyber ho také.`,
      );
    }
  }
  if (edgeFields.length) rec = withoutEdgeLinks(rec, edgeFields);
  return rec as unknown as ModelItem['record'];
}
