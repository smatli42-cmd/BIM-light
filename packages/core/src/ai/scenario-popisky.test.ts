// Scénář AI: popisky prvků (docs/navrh-editor-popisek.md, kap. 6) – věty uživatele, každá jeden příkaz.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  elementId: string;
  typeName: string;
  rows: string[];
  outside: boolean;
  leader: boolean;
}

describe('AI: popisky nábytku (navrh-editor-popisek 6)', () => {
  it('„u nábytku ukaž označení a pod ním šířku × hloubku“ je jeden příkaz a AI ví, kolik popisek změnil', () => {
    const c = start();
    const cabinet = (x: number, width = 600) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          storeyId: c.storeyId,
          point: { x, y: 3300 },
          ...{ width, height: 720, depth: 560, doors: 1 },
        })[0],
      );
    const ids = [cabinet(500), cabinet(1500), cabinet(2500, 900)];
    c.ai.call('label.addAll', { storeyId: c.storeyId, target: 'furniture' });
    const labels = () => c.ai.call<Row[]>('label.list', { storeyId: c.storeyId });
    expect(labels().map((l) => l.rows)).toEqual([['A01'], ['A01'], ['A02']]);

    c.ai.call('labelType.update', {
      target: 'furniture',
      rows: ['{Označení}', '{Šířka} × {Hloubka}'],
    });
    expect(labels().map((l) => l.rows)).toEqual([
      ['A01', '600 × 560'],
      ['A01', '600 × 560'],
      ['A02', '900 × 560'],
    ]);

    // „Popisky nábytku zvětši na 10 mm“.
    c.ai.call('labelType.update', { target: 'furniture', size: 10 });
    const types = c.ai.call<{ name: string; isDefault: boolean; size: number; usage: { labels: number } }[]>(
      'labelType.list',
      { target: 'furniture' },
    );
    expect(types.find((t) => t.isDefault)).toMatchObject({ name: 'Kolečko', size: 10, usage: { labels: 3 } });

    // „Popisku A02 dej před skříň, ale bez čáry“.
    const last = must(labels().find((l) => l.elementId === ids[2]));
    c.ai.call('label.move', { labelIds: [last.id], offset: { x: 0, y: -2000 } });
    expect(must(labels()[2])).toMatchObject({ outside: true, leader: true });
    c.ai.call('label.setLeader', { elementIds: [ids[2]], leader: 'off' });
    expect(must(labels()[2])).toMatchObject({ outside: true, leader: false });

    // „A02 ukaž jen jako text s názvem“: vlastní typ jen pro jednu popisku.
    const [t] = c.ai.call<string[]>('labelType.create', { name: 'Název', shape: 'none', rows: ['{Název}'] });
    c.ai.call('label.setType', { labelIds: [last.id], typeId: t });
    expect(labels().map((l) => l.typeName)).toEqual(['Kolečko', 'Kolečko', 'Název']);
  });
});
