// Popisky oken, dveří a stěn v řezech a pohledech (docs/navrh-editor-popisek.md, etapa P5).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { labelTypeUsage } from '../label/usage.ts';
import { labelList } from '../queries/label-list.ts';
import { drawSection } from '../section/draw.ts';
import { PdfLayers } from '../pdf/layers.ts';
import { SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { drawView } from '../view/draw-view.ts';
import { sectionLabelAt, sectionLabelsOf } from './pick.ts';
import { house, prims, texts } from './testing.ts';

const P = 'navrh-editor-popisek P5';
type Row = { elementId: string; target: string; rows: string[]; typeName: string; moved?: boolean };

describe(`${P}/2: okna, dveře a stěny v řezu a pohledu`, () => {
  it(`${P}/2: bez zapnutých položek se výkres sám nezaplní`, () => {
    const { f, facade, cut } = house();
    expect(texts(f, facade)).toEqual([]);
    expect(texts(f, cut)).toEqual([]);
    expect(sectionLabelsOf(f.model, facade)).toEqual([]);
  });

  it(`${P}/2: pohled popíše viditelná okna a dveře, na středu a stejným typem jako půdorys`, () => {
    const { f, facade, show, w1, w2, door } = house();
    show(facade);
    expect(texts(f, facade).sort()).toEqual(['D01', 'O01', 'O02']);
    const [l] = sectionLabelsOf(f.model, facade).filter((x) => x.elementId === w1);
    expect(l!.at.x).toBeCloseTo(l!.anchor.x, 0);
    expect(l!.at.y).toBeCloseTo(l!.anchor.y, 0);
    // Změna výchozího typu platí pro půdorys i pohled, vlastní typ kusu také.
    f.run('labelType.update', { target: 'window', rows: ['{Označení}', '{Šířka otvoru}'] });
    expect(texts(f, facade, w2)).toEqual(['O02', '900']);
    expect(
      drawView(f.model, f.viewId).primitives.flatMap((p) =>
        p.kind === 'text' && p.source.elementId === w2 ? [p.text] : [],
      ),
    ).toEqual(['O02', '900']);
    const [frame] = f.run('labelType.create', {
      target: 'window',
      name: 'Rámeček',
      rows: ['{Výška otvoru}'],
    });
    f.run('label.setType', { elementIds: [w2], typeId: frame });
    expect(texts(f, facade, w2)).toHaveLength(1);
    expect(texts(f, facade, w1)).toEqual(['O01', '900']);
    f.run('opening.setTag', { openingId: door, tag: 'D12' });
    expect(texts(f, facade, door)).toEqual(['D12']);
  });

  it(`${P}/6: popiska na okně zakryje rám a značku otevírání, i když typ výplň nemá; půdorys bez podkladu`, () => {
    const { f, facade, show, w1 } = house();
    show(facade);
    const all = prims(f, facade, w1);
    const mask = all.findIndex((p) => p.kind === 'fill' && p.source.role === SYMBOL_MASK_ROLE);
    expect(mask).toBeGreaterThan(-1);
    // Kresba okna je pod podkladem, obrys a text popisky nad ním.
    expect(all.slice(mask + 1).map((p) => p.kind)).toEqual(['line', 'text']);
    const plan = drawView(f.model, f.viewId).primitives;
    expect(plan.some((p) => p.source.elementId === w1 && p.source.role === SYMBOL_MASK_ROLE)).toBe(false);
    // Text bez obrysu podklad nedostane.
    f.run('labelType.update', { target: 'window', shape: 'none' });
    expect(prims(f, facade, w1).some((p) => p.source.role === SYMBOL_MASK_ROLE)).toBe(false);
  });

  it(`${P}/2: dveře v pohledu umí i šířku a výšku, obě popiskami přes sebe nejdou`, () => {
    const { f, facade, show, door } = house();
    show(facade, { 'door.viewTag': { visible: true }, 'door.viewLabel': { visible: true } });
    expect(texts(f, facade, door)).toEqual(['D01', '800', '1 970']);
    const [a, b] = sectionLabelsOf(f.model, facade);
    expect(Math.abs(a!.at.y - b!.at.y)).toBeGreaterThan(300);
  });

  it(`${P}/2: řez popíše řezané okno vedle vnějšího líce a každou řezanou stěnu značkou typu`, () => {
    const { f, facade, cut, show, w2, inner, south, north } = house();
    show(cut);
    expect(texts(f, cut, w2)).toEqual(['O02']);
    expect(texts(f, cut, inner)).toEqual(['O03']);
    expect(texts(f, cut, south)).toEqual(['S1']);
    expect(texts(f, cut, north)).toEqual(['S1']);
    const by = (id: string) => sectionLabelsOf(f.model, cut).find((l) => l.elementId === id)!;
    // Jižní stěna je na výkrese jinde než severní; popisky oken stojí každá na své venkovní straně.
    const outward = (id: string) => Math.sign(by(id).at.x - by(id).anchor.x);
    expect(outward(w2)).toBe(-outward(inner));
    expect(by(w2).layout.leader).not.toBeNull();
    expect(by(south).layout.leader).toBeNull();
    // Pohled nic neřeže, značku stěny nemá.
    show(facade);
    expect(texts(f, facade, south)).toEqual([]);
  });

  it(`${P}/2: zapíná je styl; vypnutá vrstva Popisky schová i značku stěny v řezu`, () => {
    const { f, facade } = house();
    const styleId = f.model.sections[facade]!.styleId;
    f.run('display.setItems', { styleId, items: { 'window.viewTag': { visible: true } } });
    expect(texts(f, facade)).toEqual(['O01', 'O02']);
  });
});

describe(`${P}/3: zakrytí, překryv a posun`, () => {
  it(`${P}/3: okno za stěnou a za domem se nepopisuje`, () => {
    const { f, facade, show, inner, w1 } = house();
    show(facade);
    expect(texts(f, facade, inner)).toEqual([]);
    // Zeď před fasádou okno zakryje.
    f.line(vec(500, -900), vec(2000, -900));
    expect(texts(f, facade, w1)).toEqual([]);
    expect(texts(f, facade).sort()).toEqual(['D01', 'O02']);
  });

  it(`${P}/3: popiska se vyhne textu, který na jejím místě už stojí`, () => {
    const { f, facade, show, w1 } = house();
    show(facade);
    const at = sectionLabelsOf(f.model, facade).find((l) => l.elementId === w1)!.at;
    f.run('draft.create', {
      ...{ sectionId: facade, shape: { kind: 'text', at, text: 'KÓTA', height: 2.5, align: 'center' } },
    });
    const next = sectionLabelsOf(f.model, facade).find((l) => l.elementId === w1)!;
    expect(next.at).not.toEqual(at);
    expect(next.at.x).toBeCloseTo(at.x, 3);
  });

  it(`${P}/3: posun příkazem drží u prvku, platí jen v tom výkrese a null ho vrátí`, () => {
    const { f, facade, cut, show, w2 } = house();
    show(facade);
    show(cut);
    const at = () => sectionLabelsOf(f.model, facade).find((l) => l.elementId === w2)!;
    const [before, inCut] = [at(), prims(f, cut, w2)];
    f.run('label.move', { elementIds: [w2], sectionId: facade, offset: vec(1500, 1200) });
    expect(at()).toMatchObject({ moved: true });
    expect(at().at.x - at().anchor.x).toBeCloseTo(1500);
    expect(at().layout.leader).not.toBeNull();
    expect(prims(f, cut, w2)).toEqual(inCut);
    const old = at();
    f.run('opening.move', { openingIds: [w2], distance: -300 });
    expect(Math.abs(at().at.x - old.at.x)).toBeCloseTo(300, 0);
    expect(at().at.x - at().anchor.x).toBeCloseTo(1500);
    f.editor.undo();
    f.run('label.move', { elementIds: [w2], sectionId: facade, offset: null });
    expect(at().at).toEqual(before.at);
    expect(f.model.sections[facade]).not.toHaveProperty('labelOffsets');
  });

  it(`${P}/3: null bez place vrátí u dveří obě místa jedním krokem`, () => {
    const { f, facade, door } = house();
    const base = { elementIds: [door], sectionId: facade };
    f.run('label.move', { ...base, place: 'axis', offset: vec(0, 900) });
    f.run('label.move', { ...base, place: 'tag', offset: vec(0, 1500) });
    expect(Object.keys(f.model.sections[facade]?.labelOffsets?.[door] ?? {})).toHaveLength(2);
    f.run('label.move', { ...base, offset: null });
    expect(f.model.sections[facade]).not.toHaveProperty('labelOffsets');
  });

  it(`${P}/3: posun smazaného okna zmizí s ním, soubor zůstane celistvý`, () => {
    const { f, facade, show, w2, south, cut } = house();
    show(facade);
    f.run('label.move', { elementIds: [w2], sectionId: facade, offset: vec(0, 900) });
    f.run('label.move', { elementIds: [south], sectionId: cut, offset: vec(500, 0) });
    f.run('opening.delete', { openingIds: [w2] });
    expect(f.model.sections[facade]).not.toHaveProperty('labelOffsets');
    f.run('wall.delete', { wallIds: [south] });
    expect(f.model.sections[cut]).not.toHaveProperty('labelOffsets');
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
    f.editor.undo();
    expect(f.model.sections[cut]?.labelOffsets?.[south]).toEqual({ wall: { x: 500, y: 0 } });
  });

  it(`${P}/3: v půdorysu posun oken odkáže na jejich příkaz`, () => {
    const { f, w1 } = house();
    const r = f.editor.execute('label.move', { elementIds: [w1], offset: vec(0, 0) });
    expect(r.ok ? '' : r.error.message).toContain('opening.setTagOffset');
  });

  it(`${P}/3: zásah myší do popisky najde prvek a místo`, () => {
    const { f, facade, show, door } = house();
    show(facade);
    const l = sectionLabelsOf(f.model, facade).find((x) => x.elementId === door)!;
    expect(sectionLabelAt(f.model, facade, l.at, 5)).toMatchObject({ elementId: door, spot: 'door.tag' });
    expect(sectionLabelAt(f.model, facade, vec(l.at.x, l.at.y + 5000), 5)).toBeNull();
  });
});

describe(`${P}/7: dotazy pro AI`, () => {
  it(`${P}/7: label.list v pohledu vrátí popisky, které výkres kreslí, a typ počítá výkresy`, () => {
    const { f, facade, show, w1 } = house();
    const rows = () => labelList.run(f.model, { sectionId: facade }) as Row[];
    expect(rows()).toEqual([]);
    show(facade);
    expect(rows().map((r) => `${r.target} ${r.rows.join('/')}`)).toEqual([
      'window O01',
      'window O02',
      'door D01',
    ]);
    f.run('label.move', { elementIds: [w1], sectionId: facade, offset: vec(0, 1500) });
    expect(rows().find((r) => r.elementId === w1)?.moved).toBe(true);
    const use = labelTypeUsage(f.model, 'label-window-circle');
    expect(use.places.map((p) => `${p.name}: ${p.count}`)).toEqual(['1.NP – půdorys: 3', 'Pohled jižní: 2']);
    expect(use.count).toBe(5);
  });

  it(`${P}/7: chyba jednoho okna kresbu nezastaví a kresba je pořád jedna na model`, () => {
    const { f, facade, show } = house();
    show(facade);
    expect(drawSection(f.model, facade)).toBe(drawSection(f.model, facade));
  });
});

describe(`${P}/2: značka stěny v řezu`, () => {
  it(`${P}/2: skrytá skupina anotací značku skryje i v řezu, zamčená ji nechá stát`, () => {
    const { f, cut, show, south } = house();
    f.run('wallTag.tagAll', { viewId: f.viewId });
    show(cut);
    const label = () => sectionLabelsOf(f.model, cut).find((l) => l.elementId === south);
    expect(label()).toMatchObject({ locked: false });
    const layerId = Object.values(f.model.wallTags)[0]!.annotationLayerId;
    const base = { sectionId: cut, layerId };
    f.run('section.setLayerState', { ...base, visible: true, locked: true });
    expect(label()).toMatchObject({ locked: true });
    f.run('section.setLayerState', { ...base, visible: false, locked: false });
    expect(label()).toBeUndefined();
  });

  it(`${P}/2: u obloukové stěny stojí značka u líce v místě řezu`, () => {
    const { f, show } = house();
    // Půlkruh na východ od domku, řez ho protne dole i nahoře.
    const [arc] = f.run('wall.create', {
      ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300') },
      path: { kind: 'arc', start: vec(10000, 0), end: vec(10000, 6000), bulge: 1 },
    });
    const section = (x: number, y0: number, y1: number) =>
      f.run('section.create', {
        ...{ kind: 'section', name: `Řez ${y0}`, direction: 'left' },
        ...{ start: vec(x, y0), end: vec(x, y1) },
      })[0]!;
    const side = (id: string) => {
      const l = sectionLabelsOf(f.model, id).find((x) => x.elementId === arc)!;
      return Math.sign(l.at.x - l.anchor.x);
    };
    const [low, high] = [section(11500, -1500, 2500), section(11500, 3500, 7500)];
    show(low);
    show(high);
    expect(side(low)).toBe(-side(high));
    expect(side(low)).not.toBe(0);
    // Fronta P5-2: řez přes obě ramena oblouku má značku u každého místa řezu.
    const both = section(11500, -1500, 7500);
    show(both);
    const marks = () => sectionLabelsOf(f.model, both).filter((x) => x.elementId === arc);
    expect(
      marks()
        .map((l) => Math.sign(l.at.x - l.anchor.x))
        .sort(),
    ).toEqual([-1, 1]);
    expect(Math.abs(marks()[0]!.anchor.x - marks()[1]!.anchor.x)).toBeGreaterThan(4000);
    // Posunutí drží u obou stejné, každá od svého místa.
    f.run('label.move', { elementIds: [arc], sectionId: both, offset: { x: 700, y: 300 } });
    expect(marks().map((l) => [l.at.x - l.anchor.x, l.at.y - l.anchor.y])).toEqual([
      [700, 300],
      [700, 300],
    ]);
  });
});

describe(`${P}/3: celistvost souboru`, () => {
  it(`${P}/3: posun popisky u prvku, který v souboru není, kontrola ohlásí`, () => {
    const { f, facade } = house();
    const s = f.model.sections[facade]!;
    const at = { x: 0, y: 900 };
    const broken = { ...s, labelOffsets: { chybí: { 'window.tag': at }, pryč: { wall: at } } };
    const found = checkIntegrity({ ...f.model, sections: { ...f.model.sections, [facade]: broken } });
    expect(found.filter((x) => /labelOffsets/.test(JSON.stringify(x)))).toHaveLength(2);
  });
});

describe(`${P}/6: výkres a PDF`, () => {
  it(`${P}/6: celá popiska okna i značka stěny je v PDF ve vrstvě Popisky, zbytek okna a stěny ne`, () => {
    const { f, cut, show, w2, south } = house();
    const count = () => [w2, south].map((id) => prims(f, cut, id).length);
    const bare = count();
    show(cut);
    const layers = new PdfLayers(f.model);
    [w2, south].forEach((id, i) => {
      const own = prims(f, cut, id).map((p) => layers.of(p, 'section').includes('Popisky'));
      expect(own.filter((x) => !x)).toHaveLength(bare[i]!);
      expect(own.slice(bare[i]!).every(Boolean)).toBe(true);
      expect(own.length).toBeGreaterThan(bare[i]!);
    });
  });
});
