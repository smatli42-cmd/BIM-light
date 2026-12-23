// Popiska nábytku v řezu a pohledu, hromadné popsání s podmínkou a přepis označení (navrh-editor-popisek P5).
import { describe, expect, it } from 'vitest';
import type { DraftItem } from '../drafting/types.ts';
import { draftsAt } from '../drafting/pick.ts';
import { liveDraft } from '../furniture/label.ts';
import { furnitureTagLayout, isTagShape, tagContent } from '../furniture/tag.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { markUnder } from '../label/subject.ts';
import { labelValues } from '../label/fields.ts';
import { labelList } from '../queries/label-list.ts';
import type { Fixture } from '../testing/fixture.ts';
import { sectionLabelsOf } from './pick.ts';
import { house, texts } from './testing.ts';

const P = 'navrh-editor-popisek P5';

/** Domek se třemi skříněmi u severní stěny a řezem, který se na ně dívá zevnitř. */
function rooms() {
  const h = house();
  const { f } = h;
  const cab = (x: number, height: number) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(x, 3500),
      ...{ width: 800, height, depth: 600, doors: 2 },
    })[0] as Id;
  const [low, tall, higher] = [cab(700, 900), cab(1700, 2100), cab(4600, 2300)];
  const look = f.run('section.create', {
    ...{ kind: 'section', name: 'Řez B', direction: 'left' },
    ...{ start: vec(-1000, 2000), end: vec(7000, 2000) },
  })[0] as Id;
  return { ...h, low, tall, higher, look };
}
const pieceOf = (d: DraftItem | undefined) =>
  d?.shape.kind === 'label' ? d.shape.link?.elementId : undefined;
const labeled = (f: Fixture, ids: readonly string[]) => ids.map((id) => pieceOf(f.model.drafts[id]));

describe(`${P}/1: popiska nábytku v řezu a pohledu`, () => {
  it(`${P}/1: ukazuje totéž co v půdorysu a mění se s ním (text, vlastní typ, velikost, čára)`, () => {
    const { f, tall, look } = rooms();
    const [inPlan] = f.run('label.add', { elementIds: [tall] });
    const [own] = f.run('labelType.create', {
      ...{ target: 'furniture', name: 'Rámeček', shape: 'rect', size: 12, leaderEnd: 'arrow' },
      rows: ['{Označení}', '{Výška}'],
    });
    f.run('label.setType', { elementIds: [tall], typeId: own });
    // Popiska přidaná až potom do řezu vezme typ, který kus už má.
    const [inCut] = f.run('label.add', { elementIds: [tall], sectionId: look });
    const both = () =>
      [inPlan, inCut].map((id) => {
        const s = liveDraft(f.model, f.model.drafts[id as Id]!).shape;
        if (!isTagShape(s)) throw new Error('popiska');
        const { type, lines } = tagContent(s);
        return { type: type.id, size: type.size.mm, end: type.leader.end, rows: lines.map((l) => l.text) };
      });
    const same = () => {
      const [a, b] = both();
      expect(b).toEqual(a);
      return b;
    };
    expect(same()).toEqual({ type: own, size: 12, end: 'arrow', rows: ['A02', '2100'] });
    f.run('labelType.update', { typeId: own, size: 15, leaderEnd: 'dot' });
    f.run('furniture.setMark', { elementId: tall, mark: 'S7' });
    expect(same()).toEqual({ type: own, size: 15, end: 'dot', rows: ['S7', '2100'] });
    expect(texts(f, look, inCut)).toEqual(['S7', '2100']);
    f.run('label.move', { labelIds: [inCut], offset: vec(2500, 1500) });
    const s = liveDraft(f.model, f.model.drafts[inCut as Id]!).shape;
    expect(isTagShape(s) && furnitureTagLayout(s, 100).leader).toMatchObject({ end: 'dot' });
  });

  it(`${P}/3: zamčená popiska v půdorysu nebrání posunu v řezu`, () => {
    const { f, tall, look } = rooms();
    const [inPlan] = f.run('label.add', { elementIds: [tall] }) as Id[];
    const [inCut] = f.run('label.add', { elementIds: [tall], sectionId: look }) as Id[];
    f.run('draft.update', { draftIds: [inPlan], locked: true });
    const before = f.model.drafts[inPlan!];
    f.run('label.move', { elementIds: [tall], sectionId: look, offset: vec(0, 1500) });
    expect(f.model.drafts[inPlan!]).toEqual(before);
    f.run('draft.update', { draftIds: [inCut], locked: true });
    const moved = f.editor.execute('label.move', { elementIds: [tall], sectionId: look, offset: null });
    expect(moved.ok).toBe(false);
  });

  it(`${P}/3: zakrytá skříň se nepopisuje a její popiska se nekreslí ani netrefí`, () => {
    const { f, tall, look } = rooms();
    const [id] = f.run('label.add', { elementIds: [tall], sectionId: look }) as Id[];
    const owner = { kind: 'section', sectionId: look } as const;
    const at = labelList.run(f.model, { sectionId: look }) as {
      at: { x: number; y: number };
      visible: boolean;
    }[];
    const hit = () => draftsAt(f.model, f.model.sections[look]!, owner, at[0]!.at, 5).map((h) => h.id);
    expect(hit()).toEqual([id]);
    // Příčka před skříní ji v řezu zakryje.
    f.line(vec(1000, 2600), vec(2600, 2600));
    expect(texts(f, look, id)).toEqual([]);
    expect(hit()).toEqual([]);
    expect(labelList.run(f.model, { sectionId: look })).toMatchObject([{ visible: false }]);
    expect(labeled(f, f.run('label.addAll', { sectionId: look }))).not.toContain(tall);
  });
});

describe(`${P}/4: hromadné popsání s podmínkou`, () => {
  const TALL = [
    { field: 'Druh', op: 'is', value: 'atyp' },
    { field: 'Výška', op: 'greater', value: 2000 },
  ];

  it(`${P}/4: „jen skříně vyšší než 2 m“ popíše jen je a druhé spuštění nepřidá nic`, () => {
    const { f, tall, higher, look } = rooms();
    for (const scope of [{ storeyId: f.storeyId }, { sectionId: look }]) {
      const made = f.run('label.addAll', { ...scope, where: TALL });
      expect(labeled(f, made)).toEqual([tall, higher]);
      const before = f.model.cabinets;
      expect(f.run('label.addAll', { ...scope, where: TALL })).toEqual([]);
      expect(f.model.cabinets).toEqual(before);
    }
  });

  it(`${P}/4: podmínka na označení se ptá na dnešní čísla a nepřečísluje je`, () => {
    const { f, higher } = rooms();
    const mark = String(labelValues(f.model, 'furniture', higher)!['mark']);
    const where = [{ field: 'Označení', op: 'is', value: mark }];
    expect(labeled(f, f.run('label.addAll', { storeyId: f.storeyId, where }))).toEqual([higher]);
    expect(labelValues(f.model, 'furniture', higher)!['mark']).toBe(mark);
    expect(f.run('label.addAll', { storeyId: f.storeyId, where })).toEqual([]);
  });

  it(`${P}/4: neznámé pole nabídne podobné, podmínka bez hodnoty se odmítne`, () => {
    const { f } = rooms();
    const say = (where: unknown) => {
      const r = f.editor.execute('label.addAll', { storeyId: f.storeyId, where });
      return r.ok ? '' : r.error.message;
    };
    expect(say([{ field: 'Vyska skrine', op: 'empty' }])).toMatch(/Výška/);
    expect(say([{ field: 'Výška', op: 'greater' }])).toMatch(/hodnotu/);
  });

  it(`${P}/4: jen jednou za stejné označení v místnosti – výchozí vypnuto`, () => {
    const h = house();
    const twins = [700, 1700, 4600].map(
      (x) =>
        h.f.run('cabinet.create', {
          storeyId: h.f.storeyId,
          point: vec(x, 3500),
          ...{ width: 800, height: 2000, depth: 600, doors: 2 },
        })[0] as Id,
    );
    const scope = { storeyId: h.f.storeyId };
    expect(h.f.run('label.addAll', { ...scope, onePerMark: true })).toHaveLength(1);
    expect(h.f.run('label.addAll', { ...scope, onePerMark: true })).toEqual([]);
    expect(h.f.run('label.addAll', scope)).toHaveLength(twins.length - 1);
  });
});

describe(`${P}/5: přepis označení z popisky`, () => {
  it(`${P}/5: přepíše se označení prvku, ne text; obsazené se odmítne`, () => {
    const { f, tall, low, w1, w2, south, facade, look, show } = rooms();
    show(facade);
    const [id] = f.run('label.add', { elementIds: [tall], sectionId: look });
    f.run('label.setMark', { labelId: id, mark: 'K5' });
    expect(texts(f, look, id)).toEqual(['K5']);
    expect(labelValues(f.model, 'furniture', tall)!['mark']).toBe('K5');
    const taken = f.editor.execute('label.setMark', { elementId: low, mark: 'K5' });
    expect(taken.ok).toBe(false);
    f.run('label.setMark', { elementId: w1, mark: 'O21' });
    expect(texts(f, facade, w1)).toEqual(['O21']);
    expect(f.editor.execute('label.setMark', { elementId: w2, mark: 'O21' }).ok).toBe(false);
    f.run('label.setMark', { elementId: south, mark: 'OB1' });
    expect(labelValues(f.model, 'wall', south)!['mark']).toBe('OB1');
  });

  it(`${P}/5: nabídne se jen na řádku s označením, u vypočteného údaje ne`, () => {
    const { f, facade, show, w1 } = rooms();
    show(facade);
    f.run('labelType.update', { target: 'window', rows: ['{Označení}', '{Šířka otvoru} × {Výška otvoru}'] });
    const l = sectionLabelsOf(f.model, facade).find((x) => x.elementId === w1)!;
    const [mark, size] = l.layout.texts;
    const hit = { ...l, target: 'window' as const };
    expect(markUnder(f.model, hit, mark!.at)).toMatchObject({ elementId: w1, value: 'O01' });
    expect(markUnder(f.model, hit, size!.at)).toBeNull();
  });
});
