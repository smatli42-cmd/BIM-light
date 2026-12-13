// Testovací scéna stromu vrstev H1 (docs/navrh-hladiny-kategorie.md) a účelu řezů (pokyn uživatele
// 2026-12-13): vymyšlená kuchyň se dvěma skříněmi, dva stavební řezy, dva řezy nábytku a pohled; v půdorysu
// kóta, výšková kóta a text. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** Kuchyň 5000 × 3600 se zdmi do výšky 2700. */
function kitchen(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    points: [vec(0, 0), vec(5000, 0), vec(5000, 3600), vec(0, 3600)],
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 2700 } },
  });
}

/** Řezy: A, B stavební (přes celou místnost), C, D nábytku (přes skříně). */
function sections(c: SampleContext) {
  c.run('section.create', { start: vec(-1500, 1800), end: vec(6500, 1800), direction: 'left' });
  c.run('section.create', { start: vec(2500, -1500), end: vec(2500, 5100), direction: 'right' });
  c.run('section.create', {
    start: vec(1200, 3900),
    end: vec(1200, 2400),
    direction: 'left',
    purpose: 'furniture',
    name: 'Řez skříní S1',
  });
  c.run('section.create', {
    start: vec(3800, 3900),
    end: vec(3800, 2400),
    direction: 'right',
    purpose: 'furniture',
    name: 'Řez skříní S2',
  });
}

export const HLADINY_SCENE: Sample = {
  key: 'hladiny',
  title: 'Vrstvy jako strom H1 – podkategorie, Anotace, řezy podle účelu (stavební / nábytek)',
  kind: 'scena',
  date: '2026-12-13',
  description:
    'Kuchyň se dvěma skříněmi, stavební řezy A a B a dva řezy nábytku (C, D – účel Nábytek); v půdorysu ' +
    'kóta, výšková kóta a text. Zkus: Vrstvy – strom (▸ rozbalí, oko u rodiče skryje celou větev, ◐ = část ' +
    'skrytá, modrá tečka = upraveno jen v pohledu, počty prvků); Anotace › Značky řezů – v Projektu jsou ' +
    'vidět jen stavební řezy, v sadě Nábytek i řezy nábytku a výškové kóty skryté; hledání „řez“; ' +
    'Obsah › Řezy seskupené podle účelu; vyber řez a v info boxu změň Účel – značka zmizí nebo se objeví; ' +
    'nakresli řez v sadě Nábytek – dostane účel Nábytek sám.',
  build(c) {
    kitchen(c);
    cabinetAt(c, vec(1200, 3300), { width: 1800, height: 900, depth: 600, shelves: 1, doors: 2, mark: 'S1' });
    cabinetAt(c, vec(3800, 3300), {
      width: 1200,
      height: 2100,
      depth: 600,
      shelves: 4,
      doors: 2,
      mark: 'S2',
    });
    sections(c);
    const walls = Object.values(c.model.elements).filter((w) => w.category === 'wall');
    const west = walls.find((w) => w.path.start.x === 0 && w.path.end.x === 0);
    const east = walls.find((w) => w.path.start.x === 5000 && w.path.end.x === 5000);
    if (west && east)
      c.run('dimension.create', {
        viewId: c.viewId,
        kind: 'linear',
        refs: [
          { wallId: west.id, face: 'ref' },
          { wallId: east.id, face: 'ref' },
        ],
        offset: 0,
      });
    c.run('planLevelDim.create', { storeyId: c.storeyId, viewId: c.viewId, point: vec(1500, 1200) });
    c.run('draft.create', {
      storeyId: c.storeyId,
      shape: { kind: 'text', at: vec(600, 600), text: 'KUCHYŇ', height: 3.5 },
    });
  },
};

const layerByKey = (c: SampleContext, key: string) =>
  Object.values(c.model.display.layers).find((l) => l.key === key)?.id;

export const HLADINY_SEDE_SCENE: Sample = {
  key: 'hladiny-sede',
  title: 'Vrstvy H1b – stav Normální / Šedá / Skrytá (šedá stavba v sadách Elektro a Nábytek)',
  kind: 'scena',
  date: '2026-12-13',
  description:
    'Kuchyň se dvěma skříněmi a řezy; v pohledu jsou Desky šedě a Sloupy skryté (úprava pohledu). Zkus ' +
    '(s ?flags=h1b): Vrstvy – Stěny a sloupy na Šedá ' +
    'zešednou i podkategorie (pero zůstane, barva se prolne s bílou); vyber stěnu a v info boxu › Zobrazení ' +
    'uvidíš „vrstva … – šedá“; přepni styl na Elektro nebo Nábytek – stavba je šedá stavem vrstev ' +
    '(Vrstvy ukazují šedé oko), ne pravidlem. Klik na oko otevře nabídku Normální / Šedá / Skrytá; tečka u ' +
    'oka = podkategorie jinak. Pod stromem Kombinace vrstev: „Nábytek – stavba šedě“ a „Jen konstrukce“ ' +
    'přepnou vrstvy pohledu, styl v horní liště zůstane; „Uložit jako…“ uloží vlastní.',
  build(c) {
    kitchen(c);
    cabinetAt(c, vec(1200, 3300), { width: 1800, height: 900, depth: 600, shelves: 1, doors: 2, mark: 'S1' });
    sections(c);
    const slabs = layerByKey(c, 'slabs');
    const columns = layerByKey(c, 'walls.columns');
    if (slabs && columns)
      c.run('view.setLayerStates', {
        viewId: c.viewId,
        states: { [slabs]: { mode: 'halftone' }, [columns]: { mode: 'hidden' } },
      });
    savedCombos(c);
  },
};

/** Dvě uložené kombinace vrstev nezávislé na stylu (H1b, pokyn uživatele 13. 12.); pohled zůstává na výchozí. */
function savedCombos(c: SampleContext): void {
  const combo = (name: string, states: Record<string, { mode: string }>) => {
    const [id] = c.run('layerCombination.create', { name });
    if (id) c.run('layerCombination.setStates', { combinationId: id, states });
  };
  const keys = (mode: string, ...ks: string[]) =>
    Object.fromEntries(
      ks.flatMap((k) => {
        const id = layerByKey(c, k);
        return id ? [[id, { mode }]] : [];
      }),
    );
  combo('Nábytek – stavba šedě', keys('halftone', 'walls', 'slabs', 'windows', 'doors'));
  combo('Jen konstrukce', keys('hidden', 'furniture', 'ann'));
}
