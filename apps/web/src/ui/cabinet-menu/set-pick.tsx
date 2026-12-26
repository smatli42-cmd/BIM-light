// Nastavit u vybrané věci: přihrádka má světlé rozměry a obsah, čelo druh a vzhled, deska set-board.tsx, čalounění
// a kování set-fitting.tsx, tyč a nožky dosavadní vlastnosti (EditorProps); u dílců skříně zámek ruční úpravy.
import {
  hasPlacedShelves,
  laidSpaces,
  pickedProfilePart,
  type Cabinet,
  type GridPath,
} from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { pickKindOf, type PickKind } from '../../session/cabinet-menu.ts';
import type { Session } from '../../session/session.ts';
import { toggleLock } from '../cabinet-editor/editor-actions.ts';
import { EditorProps } from '../cabinet-editor/EditorProps.tsx';
import { ProfilePartRow } from '../cabinet-editor/ProfileParts.tsx';
import { PaletteBar } from '../cabinet-editor/PaletteBar.tsx';
import { Check, Num, Step } from '../cabinet-panel/fields.tsx';
import { FrontKinds, useLeaf } from '../cabinet-panel/groups-fronts.tsx';
import { DrawerDepth } from '../cabinet-panel/space-more.tsx';
import { frontsAt, type MenuCtx } from './ctx.ts';
import { GroupPage } from './groups/index.tsx';
import { LegPage } from './groups/table-leg.tsx';
import { Act, Grid, GroupTile, Note, Section } from './parts.tsx';
import { boardPageOf, SetBoard } from './set-board.tsx';
import { SetFitting } from './set-fitting.tsx';
import { SetItem } from './set-item.tsx';
import { clearOf, type Clear } from './space-size.ts';
import { TARGETS } from './targets.ts';

const same = (a: GridPath, b: GridPath) => a.join() === b.join();

/** Míra jen ke čtení (hloubka, celá šířka skříně). */
export const Fixed = ({ label, value }: { label: string; value: number }) => (
  <div class="cp-num">
    <span>{label}</span>
    <span class="cp-in cm-fixed">
      {value}
      <i>mm</i>
    </span>
  </div>
);

function Clearance(p: { s: Session; c: Cabinet; label: string; testid: string; v: Clear }) {
  const { s, c, v } = p;
  const path = v.path;
  if (!path) return <Fixed label={p.label} value={v.size} />;
  return (
    <Num
      label={p.label}
      testid={p.testid}
      of={`${c.id}/${path.join('.')}`}
      value={v.size}
      on={(size) => s.run('cabinet.setSpaceSize', { cabinetId: c.id, path: [...path], size })}
    />
  );
}

/** Pevná, nebo rovnoměrná míra (rovnoměrná se dopočítá i po změně skříně). */
function Even({
  s,
  c,
  label,
  testid,
  v,
}: {
  s: Session;
  c: Cabinet;
  label: string;
  testid: string;
  v: Clear;
}) {
  if (!v.path) return null;
  const path = [...v.path];
  const set = (on: boolean) =>
    s.run('cabinet.setSpaceSize', { cabinetId: c.id, path, size: on ? null : v.size });
  return <Check label={label} testid={testid} on={v.even} set={set} />;
}

/** Police a délka výsuvu přihrádky; police v ručních výškách jdou srovnat. */
function Content({ x, path }: { x: MenuCtx; path: GridPath }) {
  const { s, c } = x;
  const sp = laidSpaces(c).spaces.find((q) => same(q.path, path))?.panel;
  if (!sp) return null;
  if (sp.front === 'drawers') return <DrawerDepth ctx={x} path={path} sp={sp} />;
  const set = (p: Record<string, unknown>) =>
    s.run('cabinet.setSpace', { cabinetId: c.id, path: [...path], ...p });
  return (
    <Section title="Obsah">
      <div class="cm-dnes">
        <Step
          label="Nastavitelné police"
          testid="cm-shelves"
          value={sp.shelves}
          min={0}
          max={12}
          on={(shelves) => set({ shelves })}
        />
        {hasPlacedShelves(c, path) && (
          <Act
            testid="cm-shelves-even"
            run={() => s.run('cabinet.equalizeSpaces', { cabinetId: c.id, path: [...path], shelves: true })}
          >
            Srovnat police
          </Act>
        )}
      </div>
    </Section>
  );
}

function Space({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const path = pickedSpacesOf(c.id)[0] ?? [];
  const [w, h] = [clearOf(c, path, 'cols'), clearOf(c, path, 'rows')];
  const k = c.corpus;
  const back = c.boards.find((b) => b.role === 'back')?.thickness ?? 0;
  return (
    <>
      <Section title="Světlé rozměry">
        <div class="cp-row3">
          <Clearance s={s} c={c} label="Šířka" testid="cm-clear-w" v={w} />
          <Clearance s={s} c={c} label="Výška" testid="cm-clear-h" v={h} />
          {k && <Fixed label="Hloubka" value={Math.round(k.depth - back)} />}
        </div>
      </Section>
      {(w.path || h.path) && (
        <Note>
          {w.path
            ? 'Změna šířky posune příčku, ostatní přihrádky se dopočítají.'
            : 'Změna výšky posune pevnou polici, ostatní přihrádky se dopočítají.'}
        </Note>
      )}
      <div>
        <Even s={s} c={c} label="Šířka rovnoměrná" testid="cm-even-w" v={w} />
        <Even s={s} c={c} label="Výška rovnoměrná" testid="cm-even-h" v={h} />
      </div>
      {path.length > 0 && (
        <div class="cm-tlac">
          <Act testid="cm-equal" run={() => TARGETS.srovnat?.run(x)}>
            Srovnat s vedlejšími
          </Act>
          <Act testid="cm-join" on={TARGETS.sloucit?.on?.(x) ?? false} run={() => TARGETS.sloucit?.run(x)}>
            Sloučit
          </Act>
        </div>
      )}
      <Content x={x} path={path} />
    </>
  );
}

/** Dekor tyče a nožek; deska ho má v set-board.tsx. */
const Decor = ({ x: { s, c } }: { x: MenuCtx }) => (
  <div class="cp-decor">
    <span>Dekor</span>
    <PaletteBar s={s} c={c} />
  </div>
);

/** Zámek ruční úpravy: jen dílce, které staví skříň (ruční dílec přestavba nemění). */
function Lock({ x: { s, c } }: { x: MenuCtx }) {
  const own = pickedBoardsOf(c.id).flatMap((id) => c.boards.filter((b) => b.id === id && b.gen));
  if (!own.length) return null;
  const locked = own.every((b) => b.locked);
  return (
    <div class="cm-tlac">
      <Act testid="cm-lock" on={locked} run={() => toggleLock(s, c)}>
        {locked ? 'Odemknout' : 'Zamknout'}
      </Act>
      <Note>
        {locked
          ? 'Dílec drží ruční úpravu, změna skříně ho nepřepíše.'
          : 'Zamčený dílec změna skříně nepřepíše.'}
      </Note>
    </div>
  );
}

function FrontFields({ x }: { x: MenuCtx }) {
  const { leaf } = useLeaf(x);
  const own = frontsAt(x.c)?.[0]?.fronts;
  if (own || !leaf) return null;
  return (
    <>
      <Section title="Druh">
        <div class="cm-dnes">
          <FrontKinds ctx={x} />
        </div>
      </Section>
      <Section title="Vzhled čela">
        <Grid>
          <GroupTile x={x} g="vzhled" />
          <GroupTile x={x} g="uchytky" />
        </Grid>
      </Section>
    </>
  );
}

/** Vybraná lišta z profilu: rovina, kresba dráhy a smazání. */
function Strip({ x: { s, c } }: { x: MenuCtx }) {
  const p = pickedProfilePart(c, pickedBoardsOf(c.id)[0] ?? '');
  return p ? (
    <ul class="plain-list cm-dnes">
      <ProfilePartRow key={`${p.id}:${p.plane ?? 'plan'}`} s={s} c={c} p={p} />
    </ul>
  ) : null;
}

const TABLE_PART: Partial<Record<PickKind, 'podnoz' | 'deskaSt'>> = {
  podnozS: 'podnoz',
  deskaS: 'deskaSt',
};

export function SetPick({ x }: { x: MenuCtx }) {
  const kind = pickKindOf(x.c);
  if (kind === 'prihradka') return <Space x={x} />;
  if (kind === 'panel' || kind === 'dil' || kind === 'mezi') return <SetItem x={x} />;
  if (kind === 'noha' || kind === 'lub') return <LegPage x={x} />;
  if (kind === 'lista') return <Strip x={x} />;
  if (kind === 'calouneni' || kind === 'kovani') return <SetFitting x={x} />;
  if (kind === 'tyc' || kind === 'nozka')
    return (
      <div class="cm-dnes">
        <Decor x={x} />
        <EditorProps s={x.s} c={x.c} />
      </div>
    );
  if (boardPageOf(x)) return <SetBoard x={x} />;
  const part = kind && TABLE_PART[kind];
  return (
    <>
      {kind === 'celo' && <FrontFields x={x} />}
      {part && <GroupPage x={x} g={part} />}
      <SetBoard x={x} />
      <Lock x={x} />
    </>
  );
}
