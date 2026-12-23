// Revize 2026-12-24: klávesy nástrojů Řez, Popis skladby a Kóta v řezu a úchopů v okně řezu (RR-98, 102–104).
import { describe, expect, it } from 'vitest';
import { sectionDefaults } from '../../session/section-defaults.ts';
import { Session } from '../../session/session.ts';
import { at } from '../../testing/house-session.ts';
import { Controller } from '../controller.ts';
import { dimensioned, room } from './scene.ts';

const S = 'standard-rucni-kresleni 2.12';

describe('revize rozhraní 2026-12-24: klávesy v řezu a nástroj Řez', () => {
  const jogged = () => {
    const s = new Session();
    s.viewport.s = 0.1;
    sectionDefaults(s).method = 'jogged';
    s.setTool('section');
    const c = new Controller(s);
    const px = (x: number, y: number) => {
      const q = s.viewport.toScreen({ x, y });
      return { ...at(q.x, q.y), alt: true };
    };
    const click = (x: number, y: number) => (c.move(px(x, y)), c.down(px(x, y)), c.up(px(x, y)));
    const key = (k: string) => c.key({ key: k, shift: false, ctrl: false, alt: false });
    return { s, c, click, key, move: (x: number, y: number) => c.move(px(x, y)) };
  };

  it('standard-rucni-kresleni 2.4: zalomený řez – délka prvního úseku a Enter položí bod (RR-103)', () => {
    const { s, click, key, move } = jogged();
    click(0, 0);
    move(3000, 0);
    [...'4000'].forEach(key);
    key('Enter');
    expect(s.tool.overlay().markers).toHaveLength(2);
    expect(s.tool.overlay().markers![1]!.x).toBeCloseTo(4000);
  });

  it(`${S}: Backspace ubere poslední bod čáry řezu (RR-104)`, () => {
    const { s, click, key } = jogged();
    click(0, 0);
    click(3000, 0);
    click(3000, 2000);
    expect(s.tool.overlay().markers).toHaveLength(3);
    key('Backspace');
    expect(s.tool.overlay().markers).toHaveLength(2);
  });

  it(`${S}: Backspace ubere cíl kóty v řezu (RR-104)`, () => {
    const { d } = room();
    d.key('d');
    d.click(3000, 0);
    expect(d.hint()).toContain('druhou úroveň');
    d.key('Backspace');
    expect(d.hint()).toContain('Esc ukončí');
  });

  it('pravidla-interakce / Výběr: Delete při posunu hrany v řezu posun ukončí (RR-98)', () => {
    const { s, d, right } = room();
    d.click(5850, 500);
    d.click(5850, 3000);
    d.move(5850, 3300);
    expect(d.tracker().length).toBeGreaterThan(0);
    d.key('Delete');
    expect(d.tracker()).toEqual([]);
    expect(s.model.elements[right]).toBeUndefined();
  });

  it('pravidla-interakce / kóty v řezu: Enter na nezměněném čísle nic nezapíše (RR-102)', () => {
    const { s, d } = dimensioned();
    const before = s.model;
    const mid = 1370;
    d.click(6600, mid);
    d.click(6600, mid);
    const edit = s.valueEdit;
    expect(edit).toBeTruthy();
    d.runs.splice(0);
    edit!.commit(edit!.value);
    expect(d.runs).toEqual([]);
    expect(s.model).toBe(before);
  });
});
