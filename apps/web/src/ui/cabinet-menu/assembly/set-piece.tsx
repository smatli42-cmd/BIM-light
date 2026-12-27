// Nastavit u vybraného kusu sestavy (maketa: Rozměry, Upravit vnitřek a čela, Posunout v řadě, Vyjmout ze sestavy).
import type { Cabinet } from '@bim-light/core';
import { openAssemblyPiece, setAssemblyPick } from '../../../session/assembly-editor.ts';
import { groupSummary } from '../../cabinet-panel/summary.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import { Act, Note, Row, Section } from '../parts.tsx';
import { markIn, pieceSize } from './names.ts';
import type { AsmCtx } from './parts.tsx';

const SIZES = [
  ['width', 'Šířka'],
  ['height', 'Výška'],
  ['depth', 'Hloubka'],
] as const;

const PieceSizes = ({ x: { s, a }, c }: { x: AsmCtx; c: Cabinet }) => {
  const k = c.corpus;
  return (
    <Section title="Rozměry">
      {k ? (
        <div class="cp-row3">
          {SIZES.map(([key, label]) => (
            <Num
              key={key}
              label={label}
              testid={`asm-piece-${key}`}
              of={c.id}
              value={k[key]}
              on={(v) => s.run('assembly.setSize', { assemblyId: a.id, memberId: c.id, [key]: v })}
            />
          ))}
        </div>
      ) : (
        <Note>{pieceSize(c)} mm. Tenhle kus se mění ve svém editoru.</Note>
      )}
    </Section>
  );
};

export function SetPiece({ x, c }: { x: AsmCtx; c: Cabinet }) {
  const { s, a } = x;
  const k = c.corpus;
  const move = (side: 'left' | 'right') =>
    void s.run('assembly.moveMember', { assemblyId: a.id, memberId: c.id, side });
  const leave = () => {
    if (s.run('assembly.removeMember', { assemblyId: a.id, memberIds: [c.id] }).ok)
      setAssemblyPick(s, a.id, null);
  };
  return (
    <>
      <PieceSizes x={x} c={c} />
      <Row
        testid="asm-open-piece"
        name={c.table ? 'Upravit stůl' : 'Upravit vnitřek a čela'}
        pic="vnitrek"
        note={
          k
            ? `čela: ${groupSummary(s.model, c, 'cela')}, sokl: ${groupSummary(s.model, c, 'sokl')}`
            : 'otevře kus'
        }
        run={() => openAssemblyPiece(s, c.id)}
      />
      <Section title="Posunout v řadě">
        <div class="cm-tlac">
          <Act testid="asm-move-left" run={() => move('left')}>
            Doleva
          </Act>
          <Act testid="asm-move-right" run={() => move('right')}>
            Doprava
          </Act>
        </div>
      </Section>
      <Note>
        {markIn(s.model, a, c)} si vymění místo se sousedem. Při změně šířky se kusy vpravo posunou.
      </Note>
      <div class="cm-tlac">
        <Act testid="asm-piece-leave" run={leave}>
          Vyjmout ze sestavy
        </Act>
      </div>
    </>
  );
}
