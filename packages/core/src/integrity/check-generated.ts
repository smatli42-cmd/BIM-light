// Celistvost – co kopie nést nemá (revize, vzorec 3): odkaz na generátor (krov, vikýř, schodiště) míří na
// existující generátor a žádný díl není dvakrát; označení oken a dveří (O01, D01) je jedinečné.
import type { Id } from '../ids/index.ts';
import type { GeneratorLink } from '../model/types.ts';
import { allTags } from '../window/tags.ts';
import { each, who, type Owner, type Report } from './report.ts';

const GENERATORS = ['roofFrames', 'dormers', 'stairs'] as const;

function generatorChecker(r: Report) {
  const seen = new Map<string, Id>();
  return (g: GeneratorLink | undefined, o: Owner): void => {
    if (!g) return;
    r.ref(o, 'generator.generatorId', GENERATORS, g.generatorId);
    if (g.key === undefined) return;
    const slot = `${g.generatorId}\n${g.key}`;
    const other = seen.get(slot);
    if (other)
      r.add(
        'duplicate-generated',
        o,
        'generator.key',
        `${who(o)}: stejný díl generátoru (${g.key}) je v modelu dvakrát – druhý je ${other}`,
        { part: o.part, id: other },
      );
    else seen.set(slot, o.id);
  };
}

function checkTags(r: Report): void {
  const byTag = new Map<string, Id>();
  for (const [id, tag] of allTags(r.model)) {
    const key = tag.toLowerCase();
    const other = byTag.get(key);
    if (!other) {
      byTag.set(key, id);
      continue;
    }
    const o: Owner = { part: 'openings', id, label: 'Okno / dveře' };
    r.add('duplicate-tag', o, 'fill.tag', `${who(o)}: označení ${tag} má i ${other}`, {
      part: 'openings',
      id: other,
    });
  }
}

export function checkGenerated(r: Report): void {
  const check = generatorChecker(r);
  each(r, 'elements', (el, o) => check(el.generator, o));
  each(r, 'openings', (op, o) => check(op.generator, o));
  each(r, 'slabOpenings', (op, o) => check(op.generator, o));
  each(r, 'ceilings', (c, o) => check(c.generator, o));
  checkTags(r);
}
