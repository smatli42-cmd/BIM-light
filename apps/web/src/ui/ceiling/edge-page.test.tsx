// Stránka hrany podhledu podle makety (návrh podhledů P4): tvar dlaždicí, míry, celá hranice × úsek, stěna × všechny
// stěny, LED pásek, vlastní profil a poloměr rohů; každá změna je jeden krok Zpět.
import { buildSample, ceilingSummary, findSample, sequentialIds, solvedCeilings } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { showCeiling } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

const on = vi.hoisted(() => ({ edges: true }));
vi.mock('../../flags.ts', async (load) => ({
  ...(await load<typeof import('../../flags.ts')>()),
  // P5 (podhledy-strop) má vlastní testy, tady platí panel bez něj.
  flag: (name: string) => name !== 'podhledy-strop' && (name !== 'podhledy-hrany' || on.edges),
}));

installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P4';

const testid = (n: El) => n.attributes.find((a) => a.name === 'data-testid')?.value;
const all = (n: El, id: string): El[] => [
  ...(testid(n) === id ? [n] : []),
  ...n.childNodes.flatMap((c) => all(c, id)),
];

function open(sample: string) {
  const s = new Session(buildSample(must(findSample(sample)), sequentialIds()));
  showCeiling(s, must(solvedCeilings(s.model)[0]).ceiling.id);
  const root = new El('div');
  const show = () => {
    const shown = ceilingPanel(s);
    act(() => render(shown && <CeilingPanel s={s} shown={shown} />, root as never));
  };
  const read = (n: El): string => n.data + n.childNodes.map(read).join('');
  const one = () => must(solvedCeilings(s.model)[0]);
  show();
  return {
    s,
    one,
    show,
    sum: () => ceilingSummary(s.model, one()),
    ids: () => ids(root),
    text: (id: string) => read(byId(root, id)),
    value: (id: string) => byId(root, id).value,
    click: (id: string, i = 0) => (act(() => fire(must(all(root, id)[i]), 'click')), show()),
    rows: (id: string) => all(root, id).map(read),
    set(id: string, value: string) {
      const el = byId(root, id);
      el.value = value;
      act(() => fire(el, 'input'));
      act(() => fire(el, 'change'));
      act(() => fire(el, 'blur'));
      show();
    },
  };
}

describe(`${P}: stránka hrany`, () => {
  it(`${P}: seznam hran a výměry jako v maketě`, () => {
    const p = open('podhledy-hrany');
    expect(p.rows('ceiling-edge')).toContain('LED kaslíkNad stolem / Základní, 5,40\u00a0m');
    expect(p.rows('ceiling-wall-edge')).toContain('Záclonový kaslíkstěna jižní, okna, 7,20\u00a0m');
    expect(p.text('ceiling-face-area')).toBe('7,66\u00a0m²');
    expect(p.text('ceiling-led')).toBe('21,30\u00a0m');
    expect(p.text('ceiling-area')).toBe('34,56\u00a0m²');
  });

  it(`${P}: bez přepínače jsou hrany jen údaj a úroveň nemá poloměr ani hranu dokola`, () => {
    on.edges = false;
    try {
      const p = open('podhledy-urovne');
      expect(p.rows('ceiling-edge').length).toBeGreaterThan(0);
      expect(p.ids()).not.toContain('ceiling-wall-edge');
      p.click(`ceiling-level-${must(p.one().ceiling.levels?.at(-1)).id}`);
      expect(p.ids()).toContain('ceiling-level-width');
      expect(p.ids().filter((i) => /radius|ceiling-kind/.test(i))).toEqual([]);
    } finally {
      on.edges = true;
    }
  });

  it(`${P}: tvar celé hranice dlaždicí, míra a LED pásek; každé je jeden krok Zpět`, () => {
    const p = open('podhledy-urovne');
    const row = p.rows('ceiling-edge').findIndex((r) => r.includes('Nad stolem'));
    p.click('ceiling-edge', row);
    expect(p.text('infobox-title')).toBe('Rovné čelo');
    expect(p.text('ceiling-edge-place')).toBe('Hrana Nad stolem / Základní');
    expect(p.ids().filter((i) => i.startsWith('ceiling-kind-'))).toHaveLength(8);
    expect(p.text('ceiling-edge-page')).toContain('Délka 5,40\u00a0m, rozdíl výšek 250 mm.');
    const before = p.s.model;
    p.click('ceiling-kind-led');
    expect([p.text('infobox-title'), p.value('ceiling-edge-width'), p.value('ceiling-edge-height')]).toEqual([
      'LED kaslík',
      '100',
      '30',
    ]);
    expect(p.sum().ledLength).toBeCloseTo(5400, 0);
    const led = p.s.model;
    p.set('ceiling-edge-width', '150');
    p.set('ceiling-edge-color', '2700');
    p.set('ceiling-edge-strip', 'face');
    expect(Object.values(p.s.model.ceilingEdgeTypes)[0]).toMatchObject({
      width: 150,
      strip: 'face',
      light: { color: '2700', power: 9.6 },
    });
    for (let i = 0; i < 3; i++) p.s.undo();
    expect(p.s.model).toBe(led);
    p.s.undo();
    expect(p.s.model).toBe(before);
  });

  it(`${P}: Jen tento úsek změní jeden úsek a má vlastní řádek, koš ho vrátí na rovné čelo`, () => {
    const p = open('podhledy-hrany');
    const row = p.rows('ceiling-edge').findIndex((r) => r.includes('Nad stolem'));
    p.click('ceiling-edge', row);
    p.click('ceiling-edge-scope-one');
    p.click('ceiling-kind-sloped');
    expect(p.text('infobox-title')).toBe('Šikmé čelo');
    expect(p.value('ceiling-edge-angle')).toBe('45');
    p.click('ceiling-edge-close');
    const rows = p.rows('ceiling-edge').filter((r) => r.includes('Nad stolem'));
    expect(rows).toHaveLength(2);
    // Řádek výjimky otevře rovnou svůj úsek.
    p.click(
      'ceiling-edge',
      p.rows('ceiling-edge').findIndex((r) => r.startsWith('Šikmé')),
    );
    p.click('ceiling-edge-plain');
    expect(p.text('infobox-title')).toBe('Rovné čelo');
    expect(p.sum().edges.filter((e) => e.type.kind === 'sloped')).toEqual([]);
    expect(p.sum().ledLength).toBeLessThan(21300);
  });

  it(`${P}: ukončení u stěny – kaslík se dvěma kolejnicemi, jedna ho zúží, Všechny stěny`, () => {
    const p = open('podhledy-urovne');
    const row = p.rows('ceiling-wall-edge').findIndex((r) => r.includes('okna'));
    p.click('ceiling-wall-edge', row);
    expect(p.text('ceiling-edge-place')).toBe('Stěna jižní, okna');
    expect(p.ids().filter((i) => i.startsWith('ceiling-kind-'))).toHaveLength(6);
    p.click('ceiling-kind-curtain');
    expect(p.text('ceiling-edge-page')).toContain('Když stěnu posunete, kaslík jde s ní.');
    expect(p.value('ceiling-edge-width')).toBe('200');
    p.set('ceiling-edge-rails', '1');
    expect(p.value('ceiling-edge-width')).toBe('150');
    p.click('ceiling-edge-scope-all');
    expect(p.sum().wallEdges.map((e) => e.type.kind)).toEqual(Array(4).fill('curtain'));
    p.click('ceiling-kind-gap');
    expect(p.sum().wallEdges.map((e) => e.type.kind)).toEqual(Array(4).fill('gap'));
  });

  it(`${P}: Jiné míry jen tady – hrana dostane kopii druhu jedním krokem Zpět`, () => {
    const p = open('podhledy-hrany');
    const before = p.s.model;
    p.click(
      'ceiling-edge',
      p.rows('ceiling-edge').findIndex((r) => r.includes('Nad stolem')),
    );
    p.click('ceiling-edge-own');
    p.set('ceiling-edge-width', '60');
    const widths = () =>
      p
        .sum()
        .edges.filter((e) => e.type.kind === 'led')
        .map((e) => e.type.width);
    expect(widths().sort()).toEqual([100, 60].sort());
    expect(p.ids()).toContain('ceiling-edge-type');
    p.s.undo();
    p.s.undo();
    expect(p.s.model).toBe(before);
  });

  it(`${P}: Jiné míry jen tady nechá výjimku úseku na místě (kontrola rozdílu P4)`, () => {
    const p = open('podhledy-hrany');
    const row = () =>
      p.rows('ceiling-edge').findIndex((r) => r.startsWith('LED') && r.includes('Nad stolem'));
    p.click('ceiling-edge', row());
    p.click('ceiling-edge-scope-one');
    p.click('ceiling-kind-sloped');
    p.click('ceiling-edge-close');
    p.click('ceiling-edge', row());
    p.click('ceiling-edge-own');
    const kinds = p
      .sum()
      .edges.filter((e) => e.lower.name === 'Nad stolem')
      .map((e) => e.type.kind);
    expect(kinds.sort()).toEqual(['led', 'sloped']);
  });

  it(`${P}: vlastní profil se otevře v Editoru 2D a hrana ho má`, () => {
    const p = open('podhledy-urovne');
    p.click(
      'ceiling-edge',
      p.rows('ceiling-edge').findIndex((r) => r.includes('Nad stolem')),
    );
    p.click('ceiling-kind-custom');
    p.click('ceiling-edge-draw');
    const type = Object.values(p.s.model.ceilingEdgeTypes).find((t) => t.kind === 'custom');
    expect(p.s.model.profiles[type?.profileId ?? '']?.shape.kind).toBe('drawn');
  });

  it(`${P}: stránka úrovně má poloměr rohu a hranu dokola`, () => {
    const p = open('podhledy-ostruvek');
    const id = must(p.one().ceiling.levels?.[0]).id;
    p.click(`ceiling-level-${id}`);
    expect(p.value('ceiling-level-radius')).toBe('250');
    p.set('ceiling-level-radius', '400');
    expect(p.one().ceiling.levels?.[0]?.shape).toMatchObject({ radius: 400 });
    p.set('ceiling-level-radius', '900');
    expect(p.s.toasts.at(-1)?.text).toContain('Poloměr jde od 0 do 600 mm');
    p.click('ceiling-kind-floating');
    expect(p.sum().edges.find((e) => e.pair.includes(id))?.type.kind).toBe('floating');
    // Vlastní obrys pod holým stropem má poloměr u základní úrovně.
    showCeiling(p.s, must(solvedCeilings(p.s.model)[1]).ceiling.id);
    p.show();
    p.click('ceiling-level-base');
    p.set('ceiling-level-radius', '100');
    expect(solvedCeilings(p.s.model)[1]?.ceiling.outline).toMatchObject({ radius: 100 });
  });
});
