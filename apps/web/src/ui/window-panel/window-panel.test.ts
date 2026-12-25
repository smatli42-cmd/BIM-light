import { buildSample, findSample, sequentialIds, type Opening, type Sample } from '@bim-light/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import {
  common,
  handNames,
  handSide,
  selectedPieces,
  shownType,
  sizeText,
  titleOf,
  typeCounts,
  typeLine,
  windowPanelMode,
  type Piece,
} from './pieces.ts';
import { revealSum } from './RevealSection.tsx';
import { typeGroups } from './PieceSection.tsx';
import { panelLayers, thumb } from './views.ts';

const P = 'maketa-editor-typu / pravidlo 7';
let s: Session;
beforeEach(() => {
  s = new Session(buildSample(findSample('editor-typu-okna-2') as Sample, sequentialIds()));
});
const type = (mark: string) => {
  const t = Object.values(s.model.windowTypes).find((x) => x.mark === mark);
  if (!t) throw new Error(`typ ${mark} chybí`);
  return t;
};
const openings = (mark: string): Opening[] =>
  Object.values(s.model.openings).filter((o) => o.fill?.typeId === type(mark).id);
const pick = (...marks: string[]): Piece[] => {
  s.selection.only(
    'openingIds',
    marks.flatMap((k) => openings(k).map((o) => o.id)),
  );
  return selectedPieces(s) ?? [];
};

describe(`${P}: vybrané kusy a jejich společné hodnoty`, () => {
  it(`${P}: společná hodnota jen když ji mají všechny kusy`, () => {
    const list = pick('O1');
    expect(titleOf(list)).toBe('4 okna');
    expect(common(list.map((p) => p.sill))).toBeNull();
    expect(common(list.map((p) => p.status))).toBeNull();
    expect(list.map(handSide)).toEqual(['left', 'right', 'left', 'left']);
    expect(common(pick('O2').map((p) => p.sill))).toBe(900);
    expect(common([])).toBeNull();
  });

  it(`${P}: hlava, počty typů a rozměr rámu střešního okna`, () => {
    expect(titleOf(pick('D2').slice(0, 1))).toBe('Dveře D2');
    expect(titleOf(pick('D2'))).toBe('7 dveří');
    const mixed = pick('O1', 'O2');
    expect(typeCounts(mixed).map((x) => `${x.count}× ${x.type.mark}`)).toEqual(['6× O2', '4× O1']);
    expect(titleOf(pick('O3', 'D3'))).toBe('4 okna a dveře');
    expect(sizeText(type('O9')).replace(/\s/g, ' ')).toBe('780 × 1 180');
    expect(typeLine(type('O9')).endsWith(` · ${type('O9').roof?.code}`)).toBe(true);
  });

  it(`${P}: panel jen pro samotná okna a dveře nebo samotná střešní okna, jinak společný info box`, () => {
    pick('O1');
    expect(windowPanelMode(s)).toHaveLength(4);
    const wall = Object.values(s.model.elements).find((e) => e.category === 'wall');
    s.selection.toggle('wallIds', wall?.id ?? '');
    expect(windowPanelMode(s)).toBeNull();
    s.setTool('roofWindow');
    expect(windowPanelMode(s)).toBe('roof');
    s.setTool('door');
    expect(windowPanelMode(s)).toBe('door');
  });

  it(`${P}: dvoukřídlé okno není levé ani pravé – dlaždice říkají jako typ a zrcadlově`, () => {
    expect(handNames(pick('O1')).left).toBe('levé');
    expect(handNames(pick('O2')).left).toBe('jako typ');
    expect(handNames(pick('O1', 'O2')).right).toBe('zrcadlově');
  });
});

describe('navrh-nastaveni-zobrazeni / O1: sekce Ostění a zateplení', () => {
  it('navrh-nastaveni-zobrazeni / O1: souhrn řekne míru na stranách, jinou nahoře a jestli platí jen pro kus', () => {
    const [p] = pick('O2');
    if (!p) throw new Error('okno O2 chybí');
    expect(revealSum([p])).toBe('přes rám 30 · z typu');
    expect(revealSum([{ ...p, overlapTop: 0 }])).toBe('přes rám 30 · nahoře 0 · vlastní');
    expect(revealSum([{ ...p, overlap: 45 }])).toBe('přes rám 45 · vlastní');
    expect(revealSum([p, { ...p, overlapTop: 0 }])).toBe('přes rám 30 · nahoře různé · vlastní');
  });
});

describe(`${P}: náhled a nabídka typů`, () => {
  it(`${P}: náhled kreslí kus – jeho parapet, zrcadlení a rozepsanou hodnotu; typ se nezmění`, () => {
    const t = type('O1');
    const base = { sill: null, overlap: null, mirror: false };
    expect(shownType(t, base, {}).sill).toBe(900);
    expect(shownType(t, { ...base, sill: 1200 }, {}).sill).toBe(1200);
    expect(shownType(t, { ...base, sill: 1200 }, { 'window-sill': 700 }).sill).toBe(700);
    expect(shownType(t, { ...base, overlap: 0 }, {}).insulationOverlap).toBe(0);
    expect(shownType(t, { ...base, mirror: true }, {}).grid).toMatchObject({ hinge: 'right' });
    expect(t.grid).toMatchObject({ hinge: 'left' });
  });

  it(`${P}: okno a dveře mají čtyři pohledy, střešní okno bez půdorysu ve stěně; barvy z motivu`, () => {
    expect(panelLayers(type('O2')).map((l) => l.id)).toEqual(['el', 'pl', 'sc', 'd3']);
    expect(panelLayers(type('O9')).map((l) => l.id)).toEqual(['el', 'sc', 'd3']);
    expect(thumb(type('O2'), 40, 38)).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
  });

  it(`${P}: šablona, ze které typ v projektu už je, se nenabízí dvakrát`, () => {
    const [own, templates] = typeGroups(s.model, 'window');
    expect(own?.items.map((x) => x.type.mark)).toEqual(['O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7', 'O8']);
    expect(templates?.items.map((x) => x.value)).not.toContain('s:okno-1k');
    expect(templates?.items.map((x) => x.value)).toContain('s:okno-kulate');
    expect(typeGroups(s.model, 'roof')[0]?.items.map((x) => x.type.mark)).toEqual(['O9', 'O10', 'O11']);
  });
});
