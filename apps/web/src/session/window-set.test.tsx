// Lišta ukazuje sadu okna, na které se dívám (rozhodnutí uživatele 2027-01-01). Přepínač `sada-okna` je tu zapnutý.
import type { Id } from '@bim-light/core';
import { buildSample, findSample, sequentialIds, workingViewOf } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { installPanelDom, make, panel } from '../testing/panel.tsx';
import { must } from '../testing/tiny-dom.ts';
import { focus3D, open3D } from '../view3d/state.ts';
import { openSchedule, openSection, openRoomElevation } from './section-windows.ts';
import { Session } from './session.ts';
import { openWorkingSet } from './sets.ts';
import { activate, openInActive, setLayout } from './windows.ts';

vi.mock('../flags.ts', async (real) => ({
  ...(await real<typeof import('../flags.ts')>()),
  flag: () => true,
}));
installPanelDom();
const { windowSet } = await import('./window-set.ts');
const { WindowSetMenu } = await import('../ui/layout/SetMenu.tsx');

const R = 'koncepce-rozhrani 4 (sada okna 2027-01-01)';

function setup() {
  const s = new Session(buildSample(must(findSample('sada-okna')), sequentialIds()));
  const d = () => s.model.display;
  const style = (name: string) => must(Object.values(d().styles).find((x) => x.name === name)).id;
  const view = (name: string) => must(Object.values(s.model.views).find((v) => v.name === name)).id;
  const shown = () => {
    const ws = windowSet(s);
    return ws && d().styles[ws.view.styleId]?.name;
  };
  const work = () => d().styles[workingViewOf(s.model, s.storeyId)?.styleId ?? '']?.name;
  return {
    s,
    style,
    view,
    shown,
    work,
    section: must(Object.values(s.model.sections).find((x) => x.name === 'Řez v Projektu')).id,
  };
}
const rooms = (s: Session): Id => make(s, 'schedule.create', { name: 'Místnosti', source: 'rooms' });
type Setup = ReturnType<typeof setup>;

const OPEN: Record<string, (x: Setup) => void> = {
  'uložený pohled': ({ s, view }) => openInActive(s, view('Projekt')),
  řez: ({ s, section }) => openSection(s, section),
  '3D pohled': ({ s }) => (open3D(s), focus3D(s)),
};

describe(R, () => {
  it(`${R}: pracovní okno, uložený pohled a řez ukážou svou sadu`, () => {
    const x = setup();
    expect(x.shown()).toBe('Studie');
    openInActive(x.s, x.view('Projekt'));
    expect(x.shown()).toBe('Projekt');
    openSection(x.s, x.section);
    expect(x.shown()).toBe('Projekt');
  });

  it(`${R}: při dvou oknech platí aktivní`, () => {
    const x = setup();
    setLayout(x.s, 2);
    activate(x.s, 1);
    openInActive(x.s, x.view('Projekt'));
    expect(x.shown()).toBe('Projekt');
    activate(x.s, 0);
    expect(x.shown()).toBe('Studie');
  });

  it.each(Object.keys(OPEN))(`${R}: volba změní jen sadu tohoto okna, jeden krok Zpět (%s)`, (kind) => {
    const x = setup();
    must(OPEN[kind])(x);
    const was = x.shown();
    const before = x.s.editor.mark().seq;
    windowSet(x.s)?.pick(x.style('Elektro'));
    expect([x.shown(), x.work()]).toEqual(['Elektro', 'Studie']);
    expect(x.s.editor.mark().seq - before).toBe(1);
    x.s.undo();
    expect(x.shown()).toBe(was);
  });

  it(`${R}: výkres obkladu má svou sadu, výkaz žádnou`, () => {
    const x = setup();
    openRoomElevation(x.s, Object.keys(x.s.model.roomElevations)[0] as Id);
    expect(windowSet(x.s)?.kind).toBe('roomElevation');
    windowSet(x.s)?.pick(x.style('Elektro'));
    expect([x.shown(), x.work()]).toEqual(['Elektro', 'Studie']);
    openSchedule(x.s, rooms(x.s));
    expect(windowSet(x.s)).toBeNull();
  });

  it(`${R}: stejná sada znovu úpravy nezruší`, () => {
    const x = setup();
    openInActive(x.s, x.view('Projekt, jiné vrstvy'));
    const before = x.s.model;
    windowSet(x.s)?.pick(x.style('Projekt'));
    expect(x.s.model).toBe(before);
  });

  it(`${R}: zamčený pohled sadu změní a zůstane zamčený`, () => {
    const x = setup();
    const viewId = x.view('Projekt');
    x.s.run('view.setLock', { viewId, locked: true });
    openInActive(x.s, viewId);
    windowSet(x.s)?.pick(x.style('Studie'));
    expect([x.shown(), x.s.model.views[viewId]?.locked]).toEqual(['Studie', true]);
  });

  it(`${R}: Pracovní okno v sadě otevře pracovní okno, pohled nechá být`, () => {
    const x = setup();
    openInActive(x.s, x.view('Projekt'));
    openWorkingSet(x.s, x.style('Elektro'));
    expect([x.s.view.saved, x.shown(), x.s.model.views[x.view('Projekt')]?.styleId]).toEqual([
      false,
      'Elektro',
      x.style('Projekt'),
    ]);
  });
});

describe(`${R}: nabídka`, () => {
  const menu = (x: Setup) => {
    const p = panel(() => <WindowSetMenu s={x.s} />);
    p.click('set-open');
    return p;
  };

  it(`${R}: Nová sada kopíruje sadu okna, ne pracovního, a dostane ji jen okno`, () => {
    const x = setup();
    openInActive(x.s, x.view('Projekt'));
    vi.stubGlobal('prompt', () => 'Moje');
    menu(x).click('set-new');
    const d = x.s.model.display;
    expect([x.shown(), x.work()]).toEqual(['Moje', 'Studie']);
    const combo = (name: string) =>
      d.layerCombinations[d.styles[x.style(name)]?.layerCombinationId ?? '']?.states;
    expect(combo('Moje')).toEqual(combo('Projekt'));
    x.s.undo();
    expect(x.shown()).toBe('Projekt');
  });

  it(`${R}: jiné Vrstvy = hvězdička a Vrátit k sadě`, () => {
    const x = setup();
    const viewId = x.view('Projekt, jiné vrstvy');
    openInActive(x.s, viewId);
    const p = menu(x);
    expect(p.text('style-state')).toBe('uložený pohled Projekt, jiné vrstvy · sada: Projekt (upraveno)');
    p.click('style-reset');
    expect(x.s.model.views[viewId]?.layerCombinationId).toBeNull();
    expect(p.show()).not.toContain('set-changed');
  });

  it(`${R}: ručně skrytý prvek nabídka odliší od sady a odkryje`, () => {
    const x = setup();
    const viewId = x.view('Projekt, skrytá zeď');
    openInActive(x.s, viewId);
    const p = menu(x);
    expect(p.text('set-unhide')).toContain('Odkrýt ručně skryté (1)');
    p.click('set-unhide');
    expect(x.s.model.views[viewId]?.hiddenElements ?? []).toEqual([]);
  });

  it(`${R}: Pracovní okno v sadě… je v nabídce jen mimo pracovní okno`, () => {
    const x = setup();
    expect(menu(x).show()).not.toContain('set-working');
    openInActive(x.s, x.view('Projekt'));
    const p = menu(x);
    p.click('set-working');
    p.click('working-style-Elektro');
    expect([x.s.view.saved, x.shown()]).toEqual([false, 'Elektro']);
  });

  it(`${R}: okno bez sady neukáže cizí`, () => {
    const x = setup();
    openSchedule(x.s, rooms(x.s));
    const p = menu(x);
    expect(p.text('set-name')).toBe('–');
    expect(p.show()).not.toContain('style-Projekt');
  });
});
