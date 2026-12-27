// Ovládání Obsahu klikem: sbalení, hledání, nabídka ⋯, dělení a filtr, patička.
import { act } from 'preact/test-utils';
import { orderedViewFolders, sheetsBySource } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { contents } from '../../testing/contents.ts';
import { longModel } from '../../testing/long-model.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { fire, must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { ContentLists } = await import('./ContentLists.tsx');

const T = 'navrh-obsah 2';
const setup = () => {
  const s = new Session(longModel());
  return { s, p: contents(panel(() => <ContentLists s={s} />)) };
};

describe(`${T}: ovládání seznamů klikem`, () => {
  it(`${T}.1: klik na skupinu a kus sbalí a rozbalí, klik na řádek otevře pohled`, () => {
    const { s, p } = setup();
    expect(p.show()).not.toContain('piece-view-row-půdorys');
    p.click('piece-group-N01 Kuchyňská linka');
    p.click('piece-view-row-čelo');
    expect(p.text('cl-footer')).toContain('N01 Kuchyňská linka – čelo');
    p.click('piece-group-N01 Kuchyňská linka');
    expect(p.show()).not.toContain('piece-view-row-půdorys');
    // Sbalená skupina řekne, že je v ní otevřený pohled.
    expect(p.text('cl-here')).toContain('N01 Kuchyňská linka – čelo');
    expect(s.editor.canUndo).toBe(false);
  });

  it(`${T}.1: Sbalit vše nechá jen hlavičky, podruhé vše rozbalí`, () => {
    const { p } = setup();
    p.click('cl-collapse');
    expect(p.show().filter((x) => x.startsWith('open-') || x.startsWith('piece-'))).toEqual([]);
    p.click('cl-collapse');
    expect(p.show().filter((x) => x.startsWith('piece-group-'))).toHaveLength(14);
    expect(p.show()).toContain('piece-view-row-půdorys');
  });

  it(`${T}.2: hledání bez výsledku nabídne druhou záložku a přepne do ní`, () => {
    const { p } = setup();
    p.search('INT.01');
    expect(p.show()).not.toContain('open-storey-1.NP');
    p.click('cl-elsewhere');
    expect(p.show().filter((x) => x === 'view-source').length).toBe(4);
  });

  it(`${T}.5: Dělit podle výkresu a Jen bez výkresu; filtr je vidět a jde zrušit`, () => {
    const { p } = setup();
    p.click('ct-views');
    p.click('cl-filter');
    p.click('cl-by-sheet');
    expect(p.show()).toContain('cl-toggle-Ještě není na výkresu');
    p.click('cl-filter');
    p.click('cl-free');
    expect(p.show().filter((x) => x.startsWith('cl-toggle-'))).toEqual(['cl-toggle-Ještě není na výkresu']);
    expect(p.show()).toContain('cl-chip-free');
    p.click('cl-chip-free');
    expect(p.show()).toContain('cl-toggle-D.1.4 Elektro');
  });

  it(`${T}.6: nabídka ⋯ udělá totéž co příkaz: zařadit do Pohledů, umístit na nový výkres jedním krokem Zpět`, () => {
    const { s, p } = setup();
    const before = s.model;
    p.click('piece-group-N03 Jídelní lavice');
    const more = () => p.more('piece-view-row-čelo');
    more();
    p.click('cl-in-views');
    const front = Object.values(s.model.sections).find((x) => x.name === 'N03 Jídelní lavice – čelo');
    expect(front?.inViews).toBe(true);
    s.undo();
    more();
    p.click('cl-place');
    p.click('cl-to-new');
    expect(sheetsBySource(s.model).get(`section:${front?.id}`)).toHaveLength(1);
    expect(s.model.sections[front?.id ?? '']?.inViews).toBe(true);
    s.undo();
    expect(s.model).toBe(before);
  });

  it(`${T}.6: Přejmenovat v nabídce otevře pole s celým názvem a Zpět vrátí původní`, () => {
    const { s, p } = setup();
    p.click('ct-views');
    p.click('cl-toggle-Situace');
    p.more('saved-view');
    p.click('cl-rename');
    p.el('cl-rename-input').value = 'Situace C.1';
    p.fire('cl-rename-input', 'keydown', { key: 'Enter' });
    expect(Object.values(s.model.views).some((v) => v.name === 'Situace C.1')).toBe(true);
    s.undo();
    expect(Object.values(s.model.views).some((v) => v.name === 'Situace C.1')).toBe(false);
  });
});

it('navrh-obsah / Rozhodl Code 1: malý projekt má rozbalené všechno, i když má výchozí výkazy', () => {
  const s = new Session();
  s.run('section.create', { start: { x: -1000, y: 2000 }, end: { x: 9000, y: 2000 } });
  expect(Object.keys(s.model.schedules).length).toBeGreaterThan(15);
  const p = contents(panel(() => <ContentLists s={s} />));
  for (const id of ['open-section-Řez A', 'open-storey-1.NP', 'open-schedule-Výkaz stěn'])
    expect(p.show()).toContain(id);
});

describe(`${T}: kontrola rozdílu 27. 12. 2026`, () => {
  /** Pohled z Elektra ještě na výkres v jiné složce: při dělení podle výkresu je v seznamu dvakrát. */
  const twice = () => {
    const t = setup();
    const { s } = t;
    const view = must(Object.values(s.model.views).find((v) => v.name.startsWith('Půdorys 2.NP – zásuvky')));
    const sheet = must(Object.values(s.model.sheets).find((x) => x.name === 'Koordinační situace'));
    s.run('sheet.place', { sheetId: sheet.id, source: { kind: 'view', id: view.id } });
    return { ...t, view };
  };

  it(`${T}.6: pohled na výkresech ve dvou složkách má při přejmenování jen jedno pole`, () => {
    const { p } = twice();
    p.click('ct-views');
    p.click('cl-filter');
    p.click('cl-by-sheet');
    p.click('cl-toggle-C Situační výkresy');
    p.click('cl-toggle-D.1.4 Elektro');
    p.more('saved-view');
    p.click('cl-rename');
    expect(p.show().filter((x) => x === 'cl-rename-input')).toHaveLength(1);
  });

  it(`${T}.6: Nová složka z jiného dělení přepne na složky a hned ji jde pojmenovat`, () => {
    const { s, p } = setup();
    p.click('ct-views');
    p.click('cl-filter');
    p.click('cl-by-sort');
    p.click('cl-toggle-Situace');
    p.more('saved-view');
    p.click('cl-folder');
    p.click('cl-folder-new');
    expect(p.show()).toContain('cl-rename-group');
    p.el('cl-rename-group').value = 'Situace C';
    p.fire('cl-rename-group', 'keydown', { key: 'Enter' });
    expect(Object.values(s.model.viewFolders).find((f) => f.name === 'Situace C')?.items).toHaveLength(1);
  });

  it(`${T}.6: celý kus jde z Pohledů odebrat i když v nich nejsou všechny jeho pohledy`, () => {
    const { s, p } = setup();
    const inViews = () =>
      Object.values(s.model.sections).filter((x) => x.inViews && x.name.startsWith('N02 ')).length;
    expect(inViews()).toBe(2);
    p.click('ct-views');
    p.click('cl-filter');
    p.click('cl-by-piece');
    act(() =>
      fire(must(p.el('piece-group-N02 Ostrůvek s výklopným stolem').parentNode?.childNodes.at(-1)), 'click'),
    );
    p.show();
    p.click('cl-piece-from-views');
    expect(inViews()).toBe(0);
  });

  it(`${T}.7: Shift dobere jen řádky, které jsou vidět`, () => {
    const { p } = setup();
    p.click('ct-views');
    p.click('cl-toggle-Bourací práce');
    p.click('cl-toggle-Elektro');
    p.click('cl-pick-mode');
    const checks = () => p.every('view-check');
    act(() => fire(must(checks()[0]), 'click'));
    p.show();
    act(() => fire(must(checks().at(-1)), 'click', { shiftKey: true }));
    p.show();
    // Bourací práce 2 + Elektro 4; sbalené složky mezi nimi zůstanou.
    expect(p.all()).toContain('Vybráno 6');
  });
});

describe('navrh-obsah / OB3: složky z nabídky, levým klikem', () => {
  const open = () => {
    const t = setup();
    const { s, p } = t;
    p.click('ct-views');
    const folders = () => orderedViewFolders(s.model).map((f) => f.name);
    /** ⋯ v hlavičce složky. */
    const head = (name: string) => {
      act(() => fire(must(p.el(`cl-toggle-${name}`).parentNode?.childNodes.at(-1)), 'click'));
      p.show();
    };
    const items = (name: string) =>
      must(Object.values(s.model.viewFolders).find((f) => f.name === name)).items.map((r) => r.id);
    return { ...t, folders, head, items };
  };

  it('navrh-obsah / OB3: + › Nová složka založí prázdnou složku dole a hned ji pojmenuje; nezmizí', () => {
    const { s, p, folders } = open();
    p.search('elektro');
    p.click('view-new');
    p.click('view-new-folder');
    p.el('cl-rename-group').value = 'Statika';
    p.fire('cl-rename-group', 'keydown', { key: 'Enter' });
    expect(folders().at(-1)).toBe('Statika');
    expect(p.show()).toContain('cl-toggle-Statika');
    expect(p.all()).toContain('Prázdná složka.');
    s.undo();
    s.undo();
    expect(folders()).not.toContain('Nová složka');
  });

  it('navrh-obsah / OB3: složku jde posunout výš a níž, první výš ne; Zrušit pohledy nechá', () => {
    const { s, p, folders, head } = open();
    head('Půdorysy pro stavbu');
    p.click('cl-up');
    expect(folders().slice(0, 2)).toEqual(['Půdorysy pro stavbu', 'Situace']);
    head('Půdorysy pro stavbu');
    expect(p.el('cl-up').disabled).toBe(true);
    p.click('cl-down');
    expect(folders().slice(0, 2)).toEqual(['Situace', 'Půdorysy pro stavbu']);
    const n = Object.keys(s.model.views).length;
    head('Elektro');
    p.click('cl-folder-drop');
    expect(folders()).not.toContain('Elektro');
    expect(Object.keys(s.model.views)).toHaveLength(n);
    expect(p.show()).toContain('cl-toggle-Bez složky');
  });

  it('navrh-obsah / OB3: řez jde do složky půdorysů a tam o místo výš', () => {
    const { s, p, items } = open();
    const cut = items('Řezy')[0];
    p.click('cl-toggle-Řezy');
    p.more('view-source');
    p.click('cl-folder');
    p.click('cl-folder-Situace');
    expect(items('Situace').at(-1)).toBe(cut);
    p.click('cl-toggle-Řezy');
    p.click('cl-toggle-Situace');
    p.more('view-source');
    p.click('cl-up');
    expect(items('Situace').indexOf(must(cut))).toBe(1);
    s.undo();
    s.undo();
    expect(items('Řezy')[0]).toBe(cut);
  });

  it('navrh-obsah / OB3: přejmenovat na název jiné složky nejde', () => {
    const { p, folders, head } = open();
    head('Elektro');
    p.click('cl-folder-rename');
    p.el('cl-rename-group').value = 'Situace';
    p.fire('cl-rename-group', 'keydown', { key: 'Enter' });
    expect(folders()).toContain('Elektro');
  });
});
