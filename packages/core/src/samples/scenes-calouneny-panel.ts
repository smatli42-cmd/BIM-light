// Scéna samostatného čalouněného panelu (docs/STAV-nabytek-atyp.md, „Čalouněný panel“; zadání uživatele 2026-12-26):
// dětský pokoj ze dvou modulových skříněk s mezerou – sedák mezi nimi, panely na boku, na dvířkách, na vnitřní straně
// příčky, na stropě přes hranu a opěrák na stěně za modulem; moduly jsou v jedné sestavě. Data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { ROSETTE, TURNED_LEG } from './nursery-parts.ts';
import type { Sample, SampleContext } from './types.ts';

const MODULE = { width: 800, height: 1000, depth: 450, plinth: 80 } as const;

/** Modul u zadní stěny; vrátí id a hledání dílce podle názvu. */
function cabinet(c: SampleContext, wallId: Id, x: number, name: string) {
  const [id] = c.run('cabinet.create', { wallId, point: vec(x, 3000), name, ...MODULE });
  const board = (test: string) => {
    const all = c.model.cabinets[id as Id]?.boards ?? [];
    const hit = all.find((b) => b.name === test) ?? all.find((b) => b.gen?.startsWith(test));
    if (!hit)
      throw new Error(`Scéna čalouněný panel: chybí dílec ${test} (${all.map((b) => b.name).join()})`);
    return { board: [id, hit.id] };
  };
  return { id: id as Id, board };
}

const cushion = (c: SampleContext, mount: object, params: object = {}, more: object = {}) =>
  c.run('item.place', { template: 'cushionPanel', mount, params, ...more });

export const PANEL_SCENE: Sample = {
  key: 'calouneny-panel',
  title: 'Čalouněný panel – polštář na kterékoli ploše, sedák mezi skříněmi',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Dva moduly s mezerou 900 mm v jedné nábytkové sestavě. Mezi nimi drží sedák (šířku převzal z mezery, výška sedu ' +
    '450) a opěrák; na levém boku levého modulu panel ze dvou polí 300 × 300, na dvířkách pravého modulu kosočtverce, ' +
    'na vnitřní straně příčky panel s kanály, na horní desce podsedák a na stěně za levým modulem opěrák ze dvou polí. ' +
    'Čalounění patří sestavě: posuň, zkopíruj nebo smaž ji celou a jde s ní. Zkus s novým menu (?flags=nabytek-menu): ' +
    'klikni na polštář a zvol Upravit v editoru – vzdálenosti od hran, vzor i otočení jsou tam; v editoru sestavy ' +
    'přidej další ve skupině Čalounění a díly. Ve 3D otevři dvířka – panel jede s nimi. Výpis nábytku sečte stejné ' +
    'panely do jednoho řádku. V knihovně dílů je rozeta (jedna už je na pravém křídle) a soustružená noha: ' +
    'v editoru skříně je přidělej rukou kamkoli.',
  build(c) {
    const [back] = c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300') },
      points: [vec(0, 3000), vec(5200, 3000), vec(5200, 0)],
    });
    const a = cabinet(c, back as Id, 1200, 'Modul s poličkami');
    const b = cabinet(c, back as Id, 2900, 'Modul s dvířky');
    c.run('cabinet.splitSpace', { cabinetId: a.id, path: [], dir: 'cols', count: 2 });
    c.run('cabinet.setSpace', { cabinetId: b.id, path: [], front: 'doors', handle: null });
    const cabinets = [a.id, b.id];
    // Sestava dřív než čalounění: srovná hloubku korpusů, panely se pak vystředí.
    c.run('assembly.create', { memberIds: cabinets, name: 'Koutek v dětském pokoji' });
    cushion(
      c,
      { kind: 'between', cabinets, level: 450 },
      { height: 430, thickness: 80, pattern: 'channelsV' },
    );
    cushion(
      c,
      { kind: 'between', cabinets, pose: 'back', level: 470 },
      { height: 400, pattern: 'channelsV' },
    );
    const square = { width: 300, height: 300 };
    cushion(c, { kind: 'face', host: a.board('bok levý') }, square, { array: { rows: 2 } });
    const [door] = c.model.cabinets[b.id]?.boards.filter((x) => x.role === 'door') ?? [];
    cushion(
      c,
      { kind: 'face', host: { board: [b.id, door?.id] } },
      { ...square, height: 600, pattern: 'diamonds', pitch: 150 },
    );
    cushion(
      c,
      { kind: 'face', host: a.board('příčka'), side: 'right' },
      { ...square, height: 500, thickness: 40, pattern: 'channelsH', board: 9 },
    );
    cushion(c, { kind: 'face', host: b.board('strop') }, { width: 780, height: 420, pattern: 'piped' });
    cushion(
      c,
      { kind: 'face', host: { behind: a.id }, u: 400, v: 1300 },
      { width: 390, height: 400, corner: 60, pattern: 'squares', pitch: 195 },
      { array: { cols: 2, gap: [20, 20] } },
    );
    // Dva díly „od AI“ v knihovně, rozeta rovnou i na pravém křídle.
    const [rosette] = c.run('itemTemplate.create', { definition: ROSETTE });
    c.run('itemTemplate.create', { definition: TURNED_LEG });
    const second = c.model.cabinets[b.id]?.boards.filter((x) => x.role === 'door')[1];
    c.run('item.place', {
      template: rosette,
      mount: { kind: 'face', host: { board: [b.id, second?.id] } },
    });
    const styleId = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt')?.id;
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    const view = { direction: 'left', scale: 20, styleId };
    c.run('section.create', { ...view, start: vec(300, 1800), end: vec(4900, 1800), kind: 'elevation' });
    c.run('section.create', {
      ...{ start: vec(2050, 1500), end: vec(2050, 3300), direction: 'right', scale: 10, styleId },
    });
  },
};
