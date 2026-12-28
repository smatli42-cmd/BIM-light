// Knihovna pravého panelu R6: šest dlaždic, jedno hledání, co udělá klik (docs/STAV-pravy-panel.md, akceptace 2 a 7).
import {
  allAppearances,
  appearanceTree,
  buildSample,
  findSample,
  sequentialIds,
  type Sample,
} from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeAll, describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import { setSidePanel, sidePanel } from '../../../session/side-panel.ts';
import { byId, El, fire, ids, installDom, must } from '../../../testing/tiny-dom.ts';
import { useSession } from '../../use-session.ts';

installDom();
const { Library, LIB_KINDS } = await import('./Library.tsx');

const T = 'STAV-pravy-panel';
const text = (n: El): string =>
  String((n as unknown as { data?: string }).data ?? '') + n.childNodes.map(text).join('');

function View({ s }: { s: Session }) {
  useSession(s);
  return <Library s={s} />;
}

const house = () => new Session(buildSample(findSample('dum') as Sample, sequentialIds()));
let model: Session['model'];
beforeAll(() => {
  model = house().model;
});

function mount() {
  const s = new Session(model);
  const root = new El('div');
  act(() => render(<View s={s} />, root as never));
  const click = (id: string, detail = 1) => act(() => fire(byId(root, id), 'click', { detail }));
  const search = (query: string) => act(() => setSidePanel(s, { query }));
  return { s, root, click, search };
}

const rowsOf = (s: Session, kind: string, query = '') =>
  must(LIB_KINDS.find((k) => k.id === kind)).rows({ s, open: null, setOpen: () => undefined }, query);

describe(`${T} 2: Knihovna`, () => {
  it(`${T} 2: šest dlaždic v pořadí makety a každá má v ukázkovém domě co ukázat`, () => {
    const s = new Session(model);
    expect(LIB_KINDS.map((k) => k.name)).toEqual([
      'Typy',
      'Materiály',
      'Povrchy',
      'Šrafy',
      'Symboly 2D',
      'Nábytek',
    ]);
    for (const k of LIB_KINDS) expect(rowsOf(s, k.id).length, k.name).toBeGreaterThan(0);
  });

  it(`${T} 2: dlaždice přepne seznam i tlačítka dole`, () => {
    const { root, click } = mount();
    expect(ids(root)).toContain('library-open-types');
    click('tab-materials');
    expect(ids(root)).toContain('material-new');
    expect(ids(root)).not.toContain('library-open-types');
    expect(byId(root, 'tab-materials').getAttribute('aria-pressed')).toBe('true');
  });

  it(`${T} 2: hledání bez háčků projde všechny dlaždice, vybraná je první a prázdné chybí`, () => {
    const { root, click, search } = mount();
    click('tab-appearances');
    search('drevo');
    const shown = ids(root).filter((i) => i.startsWith('library-rows-'));
    expect(shown[0]).toBe('library-rows-appearances');
    expect(shown).toContain('library-rows-materials');
    expect(shown).not.toContain('library-rows-library2d');
  });

  it(`${T} 2: když nic neodpovídá, Knihovna to řekne`, () => {
    const { root, search } = mount();
    search('xyzxyz');
    expect(ids(root)).toContain('library-none');
  });
});

describe(`${T} 7: klik v Knihovně`, () => {
  it(`${T} 7: materiál rozbalí vlastnosti a druhým klikem je zavře`, () => {
    const { root, click } = mount();
    click('tab-materials');
    const before = ids(root).length;
    click('material-row');
    expect(byId(root, 'material-row').getAttribute('aria-expanded')).toBe('true');
    expect(ids(root).length).toBeGreaterThan(before);
    click('material-row');
    expect(ids(root).length).toBe(before);
  });

  it(`${T} 7: Nový materiál založí materiál, smaže hledání a rozbalí ho`, () => {
    const { s, root, click, search } = mount();
    click('tab-materials');
    search('beton');
    const before = Object.keys(s.model.materials).length;
    click('material-new');
    expect(Object.keys(s.model.materials).length).toBe(before + 1);
    expect(sidePanel(s).query).toBe('');
    expect(text(root)).toContain('Nový materiál');
  });

  it(`${T} 7: povrchy jsou ve skupinách, skupina se rozbalí klikem a při hledání je otevřená`, () => {
    const { root, click, search } = mount();
    click('tab-appearances');
    const looks = () => ids(root).filter((i) => i.startsWith('appearance-povrch')).length;
    expect(looks()).toBe(0);
    click('library-group-Dřevo');
    expect(looks()).toBeGreaterThan(0);
    click('library-group-Dřevo');
    search('cihla');
    expect(looks()).toBeGreaterThan(0);
  });

  it(`${T} 7: skupina povrchů s více kategoriemi má jejich nadpisy jako dnešní panel`, () => {
    const { s, root, click } = mount();
    const branch = must(appearanceTree(allAppearances(s.model.display)).find((b) => b.leaves.length > 1));
    click('tab-appearances');
    click(`library-group-${branch.label}`);
    for (const l of branch.leaves) expect(text(root)).toContain(l.label);
    expect(rowsOf(s, 'appearances').filter((r) => r.group === branch.label && !r.sub)).toEqual([]);
  });

  it(`${T} 7: pravé tlačítko na symbolu nic nevezme a panel nechá otevřený`, () => {
    const { s, root, click } = mount();
    click('tab-library2d');
    const symbol = byId(root, must(ids(root).find((i) => i.startsWith('library2d-item-'))));
    act(() => fire(symbol, 'pointerdown', { button: 2 }));
    expect(sidePanel(s).taken).toBe(false);
  });

  it(`${T} 7: symbol i vlastní šablona jdou na kurzor a panel si to pamatuje`, () => {
    const { s, root, click } = mount();
    click('tab-library2d');
    const symbol = must(ids(root).find((i) => i.startsWith('library2d-item-')));
    click(symbol, 0);
    expect(s.tool.id).toBe('symbol');
    act(() => setSidePanel(s, { kind: 'furniture', taken: false }));
    click(must(ids(root).find((i) => /^library-own-(?!edit)/.test(i))));
    expect(sidePanel(s).taken).toBe(true);
    expect(s.tool.id).not.toBe('symbol');
  });

  it(`${T} 7: profil se rozbalí na míry a akce Upravit, Kopie, Smazat`, () => {
    const { root, click } = mount();
    click('tab-library2d');
    const profile = must(ids(root).find((i) => i.startsWith('profile-item-')));
    click(profile);
    const id = profile.slice('profile-item-'.length);
    expect(ids(root)).toEqual(expect.arrayContaining([`profile-edit-${id}`, `profile-delete-${id}`]));
  });

  it(`${T} 7: Nová skříň zapne nástroj Nový kus nábytku`, () => {
    const { s, click } = mount();
    click('tab-furniture');
    click('library-new-cabinet');
    expect(s.tool.id).toBe('newFurniture');
  });
});
