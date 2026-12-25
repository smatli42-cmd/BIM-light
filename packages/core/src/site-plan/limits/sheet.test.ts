// Seznam ochran na výkrese a ve výkazu (navrh-situace kap. 8, S4 bod 3).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { scheduleToCsv } from '../../schedule/csv.ts';
import { scheduleTable } from '../../schedule/table.ts';
import { composeSheet } from '../../sheet/compose.ts';
import { sheetNumber } from '../../sheet/folders.ts';
import { fetchLimits } from './fetch.ts';
import { limitsNet } from './fixtures/replies.ts';
import { limitLines } from './list.ts';
import { askedPlace } from './place.ts';

const T = 'navrh-situace S4 3';
const base = buildSample(findSample('situace-omezeni')!, sequentialIds());
const editor = () => {
  const e = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const run = (name: string, p: unknown) => {
    const r = e.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created;
  };
  const list = () => Object.values(e.model.schedules).find((d) => d.source === 'site-limits')!;
  const sheets = () =>
    Object.values(e.model.sheets).filter((s) => s.drawings.some((d) => d.source.id === list().id));
  const texts = (sheetId: string) =>
    (composeSheet(e.model, sheetId)?.drawings ?? [])
      .filter((d) => d.drawing.source.id === list().id)
      .flatMap((d) => d.content?.primitives ?? [])
      .flatMap((p) => (p.kind === 'text' ? [p.text] : []));
  return { e, run, list, sheets, texts };
};

describe(`${T}: seznam na výkrese`, () => {
  it('nese každý řádek se zdrojem, spolehlivostí a dnem, místo, zdroje a větu o úřadech', () => {
    const { sheets, texts } = editor();
    const t = texts(sheets()[0]!.id);
    const all = t.join(' ');
    for (const s of ['Vinohrady, Žižkov, Vršovice', 'nezjištěno', 'NPÚ', 'VÚV', 'orientační', '25. 12. 2026'])
      expect(t).toContain(s);
    expect(t.filter((s) => s === '25. 12. 2026')).toHaveLength(13);
    expect(all).toContain('Místo: pozemek 2281/99, k. ú. Vinohrady, zjištěno 25. 12. 2026');
    expect(all).toContain('Nenahrazuje vyjádření úřadů');
    expect(all).toMatch(/VÚV T\. G\. Masaryka \(VÚV\), CC BY 4\.0/);
    // Licenci NPÚ služba neuvádí, výkres ji proto nesmí tvrdit.
    expect(all).toMatch(/Národní památkový ústav \(NPÚ\);/);
  });

  it('zúžený výkaz zdroje ani upozornění neztratí; jsou i v CSV', () => {
    const { e, run, list, sheets, texts } = editor();
    run('schedule.update', { scheduleId: list().id, fields: ['limit', 'value'] });
    const all = texts(sheets()[0]!.id).join(' ');
    expect(all).toContain('zjištěno 25. 12. 2026');
    expect(all).toContain('Nenahrazuje vyjádření úřadů');
    expect(all).toContain('nezjištěno, viz národní geoportál');
    expect(scheduleToCsv(scheduleTable(e.model, list().id)!)).toMatch(/Nenahrazuje vyjádření úřadů/);
  });

  it('druhý výkres použije tentýž výkaz; vloží se i na stávající výkres; jeden krok Zpět', () => {
    const { e, run, list, sheets } = editor();
    const before = e.model;
    run('situace.placeLimits', {});
    expect(sheets()).toHaveLength(2);
    expect(sheetNumber(e.model, sheets()[1]!)).toMatch(/^C/);
    expect(Object.values(e.model.schedules).filter((d) => d.source === 'site-limits')).toHaveLength(1);
    e.undo();
    expect(e.model).toBe(before);
    const other = Object.values(e.model.sheets).find((s) => !sheets().includes(s))!;
    run('situace.placeLimits', { sheetId: other.id });
    expect(sheets().map((s) => s.id)).toContain(other.id);
    expect(e.execute('situace.placeLimits', { sheetId: other.id }).ok).toBe(false);
    expect(list()).toBeDefined();
  });

  it('po posunu na jiný pozemek výkres řekne, že seznam platí jinde', () => {
    const { e, run, sheets, texts } = editor();
    const other = e.model.site!.parcels.find((p) => !p.role)!;
    const own = e.model.site!.parcels.find((p) => p.role === 'subject')!;
    run('site.setParcelRole', { parcelIds: [own.id], role: null });
    run('site.setParcelRole', { parcelIds: [other.id], role: 'subject' });
    expect(texts(sheets()[0]!.id).join(' ')).toContain('Seznam platí pro jiné místo');
  });

  it('bez zjištění nejde na výkres nic vložit', () => {
    const { e } = editor();
    const { limits: _l, ...site } = e.model.site!;
    const bare = new Editor(
      { ...e.model, site },
      { registry: createCoreRegistry(), newId: sequentialIds(9) },
    );
    expect(bare.execute('situace.placeLimits', {}).ok).toBe(false);
  });

  it('ukázka říká totéž, co odpověděly služby', async () => {
    const place = askedPlace(base)!;
    const { rows } = await fetchLimits(limitsNet('riegrovy'), place, '2026-12-25');
    expect(limitLines(base).map((l) => l.row)).toEqual(rows);
  });
});
