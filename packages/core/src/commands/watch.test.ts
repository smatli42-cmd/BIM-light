// Pozorovatel editoru (docs/STAV-odolnost.md, záznam kroků 1): dozví se o běhu před ním i po něm, výsledek nemění.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { createCoreRegistry } from './index.ts';
import { Editor } from './editor.ts';

const P = 'STAV-odolnost / záznam kroků';
const model = () => buildSample(findSample('zaznam-padu')!, sequentialIds());

describe(P, () => {
  it(`${P} 1: příkaz, dotaz, náhled i Zpět se ohlásí před spuštěním a po konci i s výsledkem`, () => {
    const seen: string[] = [];
    let inside: unknown = null;
    const m = model();
    const e: Editor = new Editor(m, {
      ...{ registry: createCoreRegistry(), newId: sequentialIds(5) },
      watch: (kind, name) => {
        inside = e.model;
        seen.push(`${kind} ${name}`);
        return (ok) => seen.push(ok ? 'ok' : 'ne');
      },
    });
    const wallIds = Object.keys(m.elements).slice(0, 1);
    const move = { wallIds, vector: { x: 0, y: -100 } };
    expect(e.preview('wall.move', move)).not.toBeNull();
    e.preview('wall.move', move);
    expect(e.execute('wall.move', move).ok).toBe(true);
    expect(inside).toBe(m);
    expect(e.execute('neni.takovy', {}).ok).toBe(false);
    expect(e.query('project.summary', {}).ok).toBe(true);
    e.undo();
    // Druhý stejný náhled je z mezipaměti, nic se nepočítá.
    expect(seen).toEqual([
      ...['preview wall.move', 'ok', 'command wall.move', 'ok', 'command neni.takovy', 'ne'],
      ...['query project.summary', 'ok', 'history undo', 'ok'],
    ]);
  });

  it(`${P} 6: chyba pozorovatele příkaz ani Zpět nezruší`, () => {
    const m = model();
    for (const broken of ['začátek', 'konec']) {
      const e = new Editor(m, {
        ...{ registry: createCoreRegistry(), newId: sequentialIds(5) },
        watch: () => {
          if (broken === 'začátek') throw new Error('záznam');
          return () => {
            throw new Error('záznam');
          };
        },
      });
      const wallIds = Object.keys(m.elements).slice(0, 1);
      expect(e.execute('wall.move', { wallIds, vector: { x: 0, y: -100 } }).ok).toBe(true);
      expect(e.model).not.toBe(m);
      e.undo();
      expect(e.model).toBe(m);
    }
  });
});
