import { describe, expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';
import { viewList } from '../../queries/view-list.ts';
import { viewSheets } from '../../view/on-sheets.ts';
import { savedViews, workingViewOf } from '../../view/working.ts';

describe('koncepce-rozhrani / 4: pracovní okno a uložené pohledy', () => {
  it('nový projekt i nové podlaží mají pracovní okno (saved: false)', () => {
    const f = fixture();
    expect(workingViewOf(f.model, f.storeyId)?.id).toBe(f.viewId);
    const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    expect(workingViewOf(f.model, s2 as string)?.saved).toBe(false);
  });

  it('Uložit pohled vezme nastavení okna; Načíst nastavení ho přepíše; Undo vrátí', () => {
    const f = fixture();
    f.run('view.setScale', { viewId: f.viewId, scale: 50 });
    const [v] = f.run('view.save', { viewId: f.viewId });
    const saved = f.model.views[v as string];
    expect(saved).toMatchObject({ saved: true, scale: 50, name: 'Půdorys 1.NP', storeyId: f.storeyId });
    expect(savedViews(f.model)).toHaveLength(1);
    f.run('view.setStyle', { viewId: f.viewId, styleId: f.style('Projekt') });
    f.run('view.loadSettings', { viewId: v, fromViewId: f.viewId });
    expect(f.model.views[v as string]?.styleId).toBe(f.style('Projekt'));
    f.editor.undo();
    expect(f.model.views[v as string]?.styleId).not.toBe(f.style('Projekt'));
    const [v2] = f.run('view.save', { viewId: f.viewId });
    expect(f.model.views[v2 as string]?.name).toBe('Půdorys 1.NP (2)');
  });

  it('pohled jde přejmenovat a smazat; pracovní okno smazat nejde', () => {
    const f = fixture();
    const [v] = f.run('view.save', { viewId: f.viewId, name: 'DSP půdorys' });
    f.run('view.rename', { viewId: v, name: 'PPS půdorys' });
    expect(f.model.views[v as string]?.name).toBe('PPS půdorys');
    f.run('view.delete', { viewId: v });
    expect(f.model.views[v as string]).toBeUndefined();
    const r = f.editor.execute('view.delete', { viewId: f.viewId });
    expect(r.ok).toBe(false);
  });

  it('navrh-pohledy-ovladani / 3: Duplikovat uložený pohled = kopie „<název> (2)“, další „(3)“', () => {
    const f = fixture();
    const [a] = f.run('view.save', { viewId: f.viewId, name: 'Stropy' });
    f.run('view.setScale', { viewId: a, scale: 50 });
    const [b] = f.run('view.save', { viewId: a });
    expect(f.model.views[b as string]).toMatchObject({ name: 'Stropy (2)', scale: 50, saved: true });
    const [c] = f.run('view.save', { viewId: b });
    expect(f.model.views[c as string]?.name).toBe('Stropy (3)');
  });

  it('navrh-pohledy-ovladani / 3: pohled na výkresu – view.list › sheets ukáže výkres, smazání ho tam vynechá', () => {
    const f = fixture();
    const [sheetId, v] = f.run('sheet.place', { source: { kind: 'storey', id: f.storeyId } });
    const [free] = f.run('view.save', { viewId: f.viewId, name: 'Volný' });
    expect(viewSheets(f.model, v as string)).toHaveLength(1);
    expect(viewSheets(f.model, free as string)).toEqual([]);
    const list = viewList.run(f.model, {}) as { name: string; sheets: string[] }[];
    expect(list.find((x) => x.name === 'Volný')?.sheets).toEqual([]);
    expect(list.find((x) => x.sheets.length)?.sheets[0]).toContain(
      f.model.sheets[sheetId as string]?.name ?? '',
    );
  });
});
