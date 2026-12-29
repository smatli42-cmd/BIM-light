// Nastavit u varné desky, dřezu a umyvadla na pracovní desce: míry, odstupy od hran, otočení a materiály; digestoř má
// výšku nad deskou. Příkazy item.update a appliance.placeHood.
import {
  faceOf,
  hoodBlockers,
  typeTemplate,
  type FurnitureAssembly,
  type Item,
  type Worktop,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { softPiece } from '../../../session/assembly-soft.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import { MaterialRow } from '../../item-place/MaterialRow.tsx';
import { takeAgain } from '../../item-place/take.ts';
import { menuCtx } from '../ctx.ts';
import { Act, Note } from '../parts.tsx';
import { Edges, Turn } from '../set-item.tsx';
import { PartSizes } from '../set-part.tsx';
import { isBuiltin, topHeight } from './deck.ts';
import { markIn } from './names.ts';
import type { AsmCtx } from './parts.tsx';
import { runFn } from './targets.ts';

export function SetDeck({ x: at, it }: { x: AsmCtx; it: Item }) {
  const { s, a } = at;
  const c = softPiece(s, a);
  const mount = faceOf(it);
  if (!c || !mount) return null;
  const x = menuCtx(s, c, at.wide, () => {});
  const type = s.model.itemTypes[it.typeId];
  const roles = type ? typeTemplate(s.model, type).roles : [];
  return (
    <>
      <PartSizes x={x} it={it} />
      <Edges x={x} it={it} mount={mount} />
      <Turn x={x} it={it} mount={mount}>
        <div class="cm-f">
          <span>&nbsp;</span>
          <Act
            full
            testid="cm-item-mirror"
            on={it.mirrored}
            run={() => void s.run('item.update', { itemId: it.id, mirrored: !it.mirrored })}
          >
            Zrcadlit
          </Act>
        </div>
      </Turn>
      <div>
        {roles.map((r) => (
          <MaterialRow
            key={r.key}
            s={s}
            testid={`cm-item-material-${r.key}`}
            label={roles.length > 1 ? r.label : 'Materiál'}
            value={type?.materials[r.key]}
            on={(id) => s.run('item.update', { itemId: it.id, materials: { [r.key]: id } })}
          />
        ))}
      </div>
      <div class="cm-tlac">
        <Act testid="cm-item-move" run={() => takeAgain(s, c, it)}>
          Přesunout jinam
        </Act>
        {isBuiltin(s.model, it, 'hob') && (
          <Act testid="asm-hood-add" run={() => runFn(at, 'digestor')}>
            Digestoř nad desku
          </Act>
        )}
      </div>
    </>
  );
}

/** Výška spodku digestoře nad pracovní deskou. */
export function HoodField(p: { s: Session; a: FurnitureAssembly; it: Item; tops: readonly Worktop[] }) {
  const { s, a, it } = p;
  const w = p.tops[0];
  if (!w || it.mount?.kind === 'face') return null;
  const top = topHeight(s.model, w);
  const [hit] = hoodBlockers(s.model, a, it);
  return (
    <>
      <div class="cp-row3">
        <Num
          label="Nad deskou"
          testid={`asm-hood-lift-${it.id}`}
          of={it.id}
          value={Math.round(it.elevation - top)}
          rule={{ min: 0 }}
          on={(v) => s.run('item.update', { itemId: it.id, elevation: top + v })}
        />
      </div>
      {hit && (
        <>
          <Note>
            Digestoř zasahuje do kusu {markIn(s.model, a, hit)}. Vestavná v něm zůstane, samostatná potřebuje
            volné místo.
          </Note>
          <div class="cm-tlac">
            <Act
              testid={`asm-hood-free-${it.id}`}
              run={() => void s.run('selection.delete', { cabinetIds: [hit.id] })}
            >
              Smazat kus {markIn(s.model, a, hit)}
            </Act>
          </div>
        </>
      )}
    </>
  );
}
