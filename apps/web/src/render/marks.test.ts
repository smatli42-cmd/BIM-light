// Zvýraznění vybrané anotace na plátně – obecně pro všechny druhy z registru (opakovaná chyba: vybraná značka
// 2D nebyla vidět jako vybraná; kolo oprav Z1). Každý druh anotace, který jde vybrat, se po výběru kreslí
// zvýrazněně (barva + ztluštění), ne jen kóta a 2D kresba.
import {
  buildSample,
  drawSection,
  drawView,
  ELEMENT_KINDS,
  pickKeyOfKind,
  rulesFor,
  SAMPLES,
  sequentialIds,
  type ElementKind,
  type Id,
  type Model,
  type Primitive,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { drawOptionsOf } from '../session/screen.ts';
import { MARKED_KEYS, markOf, markOwner } from './marks.ts';

const T = 'standard-rucni-kresleni 2.14';
const none = new Set<Id>();
/** Ukázkový dům má všechny druhy anotací, scéna značek přidává značky 2D (ostatní scény by test jen zpomalily). */
const SCENES = ['dum', 'znacky'];

/** Druhy anotací, které jdou vybrat (mají klíč výběru) – z registru, ne ze seznamu zapsaného ručně. */
const SELECTABLE = ELEMENT_KINDS.filter((k) => rulesFor(k).annotation && pickKeyOfKind(k));

/** Všechna primitiva všech pohledů a řezů modelu. */
function allPrimitives(s: Session, m: Model): Primitive[] {
  const opts = drawOptionsOf(s.screen);
  return [
    ...Object.values(m.views).flatMap((v) => drawView(m, v.id, opts).primitives),
    ...Object.values(m.sections).flatMap((x) => drawSection(m, x.id).primitives),
  ];
}

describe(`${T}: každý druh vybíratelné anotace se po výběru kreslí zvýrazněný`, { timeout: 120_000 }, () => {
  it(`${T}: klíče výběru anotací z registru jsou ve zvýraznění barvou kresby`, () => {
    for (const kind of SELECTABLE) expect(MARKED_KEYS, kind).toContain(pickKeyOfKind(kind));
  });

  it(`${T}: vybraný kus každého druhu anotace z ukázkových scén má zvýrazněnou kresbu (select) a bez výběru ne`, () => {
    const seen = new Set<ElementKind>();
    const missing: string[] = [];
    for (const sample of SAMPLES.filter((x) => SCENES.includes(x.key))) {
      const m = buildSample(sample, sequentialIds());
      const s = new Session(m);
      const byOwner = new Map<Id, Primitive[]>();
      for (const p of allPrimitives(s, m)) {
        const o = markOwner(m, p);
        if (o) byOwner.set(o, [...(byOwner.get(o) ?? []), p]);
      }
      for (const kind of SELECTABLE) {
        const part = rulesFor(kind).part as keyof Model;
        for (const id of Object.keys((m[part] as Record<Id, unknown>) ?? {})) {
          const own = byOwner.get(id) ?? [];
          if (!own.length) continue;
          seen.add(kind);
          const marks = { selected: new Set([id]), hover: none, flash: none };
          if (!own.every((p) => markOf(m, p, marks) === 'select'))
            missing.push(`${kind} ${id} (${sample.key})`);
          expect(own.every((p) => markOf(m, p, { selected: none, hover: none, flash: none }) === null)).toBe(
            true,
          );
        }
      }
    }
    expect(missing).toEqual([]);
    // Ukázkové scény musí obsahovat každý druh, jinak by test prošel naprázdno.
    expect([...seen].sort(), 'druhy bez kresby ve scénách').toEqual([...SELECTABLE].sort());
  });
});
