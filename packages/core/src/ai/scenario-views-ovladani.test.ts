// AI scénář ovládání uložených pohledů (návrh ovládání pohledů, body 1 a 3; základy 6, 15): „Udělej z 1.NP pohled
// Pro statika v 1:50, zduplikuj ho, kopii přejmenuj na Pro TZB, pohled Pro statika dej na výkres a kopii smaž“.
// Myší: + Nový pohled z okna, pravé tlačítko Duplikovat / Přejmenovat / Smazat; tady stejné příkazy z registru.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  name: string;
  scale: number;
  sheets: string[];
}

describe('AI scénář: ovládání uložených pohledů', () => {
  it('navrh-pohledy-ovladani / 1, 3: nový pohled z okna, duplikovat, přejmenovat, výkres, smazat', () => {
    const c = start();
    const list = () => c.ai.call<Row[]>('view.list');
    // 1. Nový pohled z okna = kopie toho, co okno ukazuje (podlaží, styl, měřítko).
    c.ai.call('view.setScale', { viewId: c.viewId, scale: 50 });
    const [statika] = c.ai.call<string[]>('view.save', { viewId: c.viewId, name: 'Pro statika' });
    // 3. Duplikovat: kopie „Pro statika (2)“ se stejným měřítkem; přejmenovat.
    const [copy] = c.ai.call<string[]>('view.save', { viewId: must(statika) });
    expect(list().find((r) => r.id === copy)).toMatchObject({ name: 'Pro statika (2)', scale: 50 });
    c.ai.call('view.rename', { viewId: must(copy), name: 'Pro TZB' });
    // Pohled na výkresu: view.list › sheets to řekne dřív, než ho AI smaže.
    c.ai.call('sheet.place', { source: { kind: 'view', id: must(statika) } });
    expect(must(list().find((r) => r.id === statika)).sheets).toHaveLength(1);
    expect(must(list().find((r) => r.name === 'Pro TZB')).sheets).toEqual([]);
    c.ai.call('view.delete', { viewId: must(copy) });
    expect(list().map((r) => r.name)).toEqual(['Pro statika']);
  });
});
