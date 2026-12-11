// Editor skříně E1 (docs/navrh-editor-skrine.md 2.2): pohled na čelo a svislý řez skříní jako dočasný řez –
// kreslí stejné jádro jako řezy projektu, nic se neukládá.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { drawCabinetEditorView, EDITOR_SECTION_ID, editorBoardAt, editorBoardRects } from './editor-view.ts';

const N = 'navrh-editor-skrine E1';
const scene = () => buildSample(findSample('nabytek')!, sequentialIds());

describe(N, () => {
  it(`${N} 2.2: čelo skříně A14 – dílce a dvě značky otevírání; model se nezmění`, () => {
    const m = scene();
    const a14 = Object.values(m.cabinets).find((c) => c.mark === 'A14')!;
    const d = drawCabinetEditorView(m, a14.id, 'front');
    const mine = d.primitives.filter((p) => p.source.elementId === a14.id);
    expect(mine.filter((p) => p.source.role.startsWith('otevírání'))).toHaveLength(2);
    expect(d.scale).toBe(20);
    expect(m.sections[EDITOR_SECTION_ID]).toBeUndefined();
  });

  it(`${N} 2.2: svislý řez skříní A14 – proříznuté dílce, bez značek otevírání`, () => {
    const m = scene();
    const a14 = Object.values(m.cabinets).find((c) => c.mark === 'A14')!;
    const mine = drawCabinetEditorView(m, a14.id, 'section').primitives.filter(
      (p) => p.source.elementId === a14.id,
    );
    expect(mine.length).toBeGreaterThan(5);
    expect(mine.some((p) => p.source.role.startsWith('otevírání'))).toBe(false);
  });

  it(`${N} 2.3: klik do čela vybere dvířka (jsou před policí), v řezu polici`, () => {
    const m = scene();
    const a14 = Object.values(m.cabinets).find((c) => c.mark === 'A14')!;
    const shelf = a14.boards.find((b) => b.role === 'shelfAdjustable')!;
    const front = editorBoardRects(m, a14, 'front').find((r) => r.boardId === shelf.id)!;
    // Čtvrtina šířky – uprostřed je spára mezi dvoukřídlými dvířky.
    const mid = {
      x: front.ring[0]!.x * 0.75 + front.ring[2]!.x * 0.25,
      y: (front.ring[0]!.y + front.ring[2]!.y) / 2,
    };
    const hit = editorBoardAt(m, a14, 'front', mid);
    expect(a14.boards.find((b) => b.id === hit)?.role).toBe('door');
    const sec = editorBoardRects(m, a14, 'section').find((r) => r.boardId === shelf.id)!;
    const ms = { x: (sec.ring[0]!.x + sec.ring[2]!.x) / 2, y: (sec.ring[0]!.y + sec.ring[2]!.y) / 2 };
    expect(editorBoardAt(m, a14, 'section', ms)).toBe(shelf.id);
  });
});

describe('připomínka uživatele 2026-12-11 / 2', () => {
  it('připomínka 2: editor kreslí jen skříň – čelo, řez i půdorys bez stěn, desek a střechy', () => {
    const m = scene();
    const a12 = Object.values(m.cabinets).find((c) => c.mark === 'A12')!;
    for (const kind of ['front', 'section', 'plan'] as const) {
      const d = drawCabinetEditorView(m, a12.id, kind);
      expect(d.primitives.length).toBeGreaterThan(3);
      expect(d.primitives.every((p) => p.source.elementId === a12.id)).toBe(true);
    }
  });
});

