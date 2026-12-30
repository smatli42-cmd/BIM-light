// Zkušební stavba 9: sada výkresů domu (docs/revize/2026-12-30-vykresy.md).
import { describe, expect, it, vi } from 'vitest';
import { browserPlatform } from '../platform/browser.ts';
import { mayDelete } from './ask-on-sheets.ts';
import { deleteStorey } from '../ui/storeys/storey-actions.ts';
import { savePdf } from './pdf-export.ts';
import { Session } from './session.ts';

const created = (r: ReturnType<Session['run']>) => {
  if (!r.ok) throw new Error(r.error.message);
  return r.created[0] ?? '';
};

describe('zkušební stavby 9-4: smazání řezu nebo výkazu, který je na výkresu, se zeptá', () => {
  const s = new Session();
  const sectionId = created(
    s.run('section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 }, name: 'Řez X' }),
  );
  const source = { kind: 'section', id: sectionId, name: 'Řez X' };

  it('mimo výkres se neptá', () => {
    expect(mayDelete(s, [source], () => false)).toBe(true);
  });

  it('na výkresu se zeptá, řekne na kterém, a odmítnutí mazání zastaví', () => {
    created(s.run('organizer.placeViews', { sources: [{ kind: 'section', id: sectionId }] }));
    const asked: string[] = [];
    const answer = (yes: boolean) => (t: string) => (asked.push(t), yes);
    expect(mayDelete(s, [source], answer(false))).toBe(false);
    expect(mayDelete(s, [source], answer(true))).toBe(true);
    expect(asked[0]).toContain('01');
    expect(asked[0]).toContain('„Řez X“');
  });

  it('prázdné podlaží, jehož půdorys je na výkresu, se taky zeptá; bez výkresu ne', () => {
    const p = new Session();
    const add = () => created(p.run('storey.insert', { storeyId: p.storeyId, where: 'above' }));
    const [onSheet, free] = [add(), add()];
    created(p.run('organizer.placeViews', { sources: [{ kind: 'storey', id: onSheet }] }));
    const asked: string[] = [];
    const answer = (yes: boolean) => (t: string) => (asked.push(t), yes);
    deleteStorey(p, free, answer(false));
    expect(p.model.storeys[free]).toBeUndefined();
    deleteStorey(p, onSheet, answer(false));
    expect(p.model.storeys[onSheet]).toBeDefined();
    deleteStorey(p, onSheet, answer(true));
    expect(p.model.storeys[onSheet]).toBeUndefined();
    expect(asked).toHaveLength(2);
  });
});

describe('zkušební stavby 9-8: export každého výkresu zvlášť', () => {
  it('po deseti souborech počká, jinak Chrome jedenáctý tiše zahodí', async () => {
    const log: string[] = [];
    const write = vi.spyOn(browserPlatform, 'writeBytes').mockImplementation(async (name) => {
      log.push(name);
    });
    const files = Array.from({ length: 21 }, (_, i) => ({
      name: `${i + 1}`,
      bytes: new Uint8Array(),
      notes: [],
    }));
    await savePdf(files as unknown as Parameters<typeof savePdf>[0], async () => void log.push('pauza'));
    write.mockRestore();
    expect(log.filter((x) => x !== 'pauza')).toHaveLength(21);
    expect([log.indexOf('pauza'), log.lastIndexOf('pauza')]).toEqual([10, 21]);
  });
});
