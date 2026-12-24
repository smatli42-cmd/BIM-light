// Revize 2026-12-24 / RD-28: dokud uživatel upravuje skupinu nebo má Editor 2D, AI do modelu nezapisuje –
// Zrušit / Zahodit by její změny vrátilo s úpravou uživatele a nikdo by se to nedozvěděl.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { closeEditor2D, openEditor2D } from '../../session/editor2d.ts';
import { finishEdit, groupUi, startEdit } from '../../session/groups.ts';
import { Session } from '../../session/session.ts';
import { runLiveTool } from './live-runner.ts';

const hall = () => new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
const storey = (s: Session, name: string) =>
  runLiveTool(s, 'command.run', { name: 'storey.create', args: { name, elevation: 9000, height: 3000 } });
const names = (s: Session) => Object.values(s.model.storeys).map((x) => x.name);

function grouped(s: Session) {
  const wall = Object.keys(s.model.elements)[0] ?? '';
  const r = s.run('group.create', { memberIds: [wall], name: 'Skupina' });
  return r.ok ? (r.created[0] ?? '') : '';
}
function block(s: Session) {
  const r = s.run('block.create', { purpose: 'symbol', units: 'paper' });
  return r.ok ? (r.created[0] ?? '') : '';
}

describe('revize 2026-12-24 / RD-28: AI během úprav uživatele', () => {
  it('RD-28: Upravit skupinu – zápis i dávka se odmítnou, čtení jde, po Zrušit AI zapíše', () => {
    const s = hall();
    startEdit(s, grouped(s));
    expect(storey(s, 'AI')).toMatchObject({ ok: false, error: { code: 'busy' } });
    expect(storey(s, 'AI').error?.message).toContain('upravuje skupinu');
    expect(runLiveTool(s, 'ai.batch', { action: 'begin', label: 'x' }).ok).toBe(false);
    expect(runLiveTool(s, 'project.summary', {}).ok).toBe(true);
    finishEdit(s, false);
    expect(storey(s, 'AI').ok).toBe(true);
    expect(names(s)).toContain('AI');
  });

  it('RD-28: Editor 2D – zápis se odmítne, po zavření jde', () => {
    const s = hall();
    openEditor2D(s, block(s));
    expect(storey(s, 'AI').error?.message).toContain('Editor 2D');
    closeEditor2D(s, false);
    expect(storey(s, 'AI').ok).toBe(true);
  });

  it('RD-28: během dávky AI úpravy skupiny ani Editor 2D nezačnou', () => {
    const s = hall();
    const [g, b] = [grouped(s), block(s)];
    runLiveTool(s, 'ai.batch', { action: 'begin', label: 'x' });
    startEdit(s, g);
    expect(groupUi(s).edit).toBeNull();
    expect(openEditor2D(s, b)).toBe(false);
  });
});
