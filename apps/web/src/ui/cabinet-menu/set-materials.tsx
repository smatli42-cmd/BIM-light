// Nastavit › Materiály podle makety: společné materiály, tloušťky a hrany, obarvit klikáním a tabulka rozpětí polic. Stůl,
// lavice a kus z dílců mají řádky podle toho, z čeho opravdu jsou.
import {
  CABINET_PALETTE,
  paletteColor,
  ROLE_DEFAULTS,
  SHELF_MATERIAL_NAMES,
  SHELF_SPANS,
  type BoardRole,
  type Cabinet,
  type Id,
} from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { paintToolOf, setPaintTool } from '../../session/cabinet-paint-tool.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import type { Session } from '../../session/session.ts';
import { RoleFields } from '../cabinet/CabinetBoards.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { More, Num } from '../cabinet-panel/fields.tsx';
import { menuKind } from './catalog.ts';
import type { MenuCtx } from './ctx.ts';
import { MatRow, PieceMaterials } from './material.tsx';
import { Act, Note, Row, Section } from './parts.tsx';

/** Společné řádky: název, poznámka a role, které řádek nastaví najednou. */
const SHARED: readonly (readonly [string, string, string, readonly BoardRole[]])[] = [
  ['carcass', 'Korpus', 'boky, dno, záda, police', ['carcass', 'back', 'shelfFixed', 'shelfAdjustable']],
  ['door', 'Čela', 'dvířka a zásuvky', ['door', 'drawerFront']],
  ['plinth', 'Sokl a lišty', '', ['plinth', 'filler']],
];
/** Tloušťky: záda zvlášť, u korpusu bez nich. */
const THICK: readonly (readonly [string, string, readonly BoardRole[]])[] = [
  ['carcass', 'Korpus', ['carcass', 'shelfFixed', 'shelfAdjustable']],
  ['door', 'Čela', ['door', 'drawerFront']],
  ['back', 'Záda', ['back']],
];
const EDGES = THICK.filter(([key]) => key !== 'back');

const spec = (c: Cabinet, role: BoardRole) => c.roles[role] ?? ROLE_DEFAULTS[role];

/** Všechny role řádku jedním krokem Zpět; odmítnutá změna nenechá půlku. */
function setRoles(s: Session, c: Cabinet, roles: readonly BoardRole[], label: string, patch: object) {
  const mark = s.editor.mark();
  for (const role of roles)
    if (!s.run('cabinet.setRole', { cabinetId: c.id, role, ...patch }).ok) return s.editor.rollback(mark);
  s.editor.squash(mark, label);
  s.changed();
}

function Common({ x: { s, c } }: { x: MenuCtx }) {
  return (
    <>
      <Section title="Společné">
        {SHARED.map(([key, label, note, roles]) => (
          <MatRow
            key={key}
            m={s.model}
            label={label}
            {...(note && { hint: note })}
            testid={`cm-mat-${key}`}
            value={c.roles[roles[0] as BoardRole]?.materialId ?? null}
            on={(materialId: Id | null) => setRoles(s, c, roles, 'Materiál skříně', { materialId })}
          />
        ))}
      </Section>
      <Section title="Tloušťky">
        <div class="cp-row3">
          {THICK.map(([key, label, roles]) => (
            <Num
              key={key}
              label={label}
              testid={`cm-thick-${key}`}
              of={c.id}
              value={spec(c, roles[0] as BoardRole).thickness}
              mixed={new Set(roles.map((r) => spec(c, r).thickness)).size > 1}
              on={(thickness) => setRoles(s, c, roles, 'Tloušťka', { thickness })}
            />
          ))}
        </div>
      </Section>
      <Section title="Hrany">
        <div class="cm-popis">
          {EDGES.map(([key, label, roles]) => (
            <Txt
              key={key}
              label={label}
              testid={`cm-edge-${key}`}
              value={spec(c, roles[0] as BoardRole).edge}
              on={(edge) => setRoles(s, c, roles, 'Hrana', { edge })}
            />
          ))}
        </div>
        <Note>Hranu jen na jedné straně nastaví vybraná deska.</Note>
      </Section>
      <More label="Rozlišit po dílcích: tloušťky, dekor, hrany" testid="cp-mat-more">
        <RoleFields s={s} c={c} />
      </More>
    </>
  );
}

/** Vzorky dekorů: vybraný zůstane v ruce a klik do kresby obarví dílec; vedle celý kus nebo jen čela najednou. */
function Paint({ x: { s, c } }: { x: MenuCtx }) {
  const now = paintToolOf(c.id);
  // Odchod ze stránky dekor odloží, jinak by další klik do kresby barvil místo výběru.
  useEffect(() => () => void (paintToolOf(c.id) && setPaintTool(s, c.id, null)), [c.id]);
  const take = (key: string) => {
    selectEditorTool(s, c.id);
    if (key !== now) setPaintTool(s, c.id, key);
  };
  const whole = (target: 'cabinet' | 'fronts') =>
    s.run('cabinet.paint', { cabinetId: c.id, decor: now, target });
  const fronts = c.boards.some((b) => b.role === 'door' || b.role === 'drawerFront');
  return (
    <Section title="Obarvit klikáním">
      <div class="cm-vzorky" data-testid="cm-paint">
        {CABINET_PALETTE.map((p) => (
          <button
            key={p.key}
            type="button"
            class="cab-swatch"
            data-testid={`cm-paint-${p.key}`}
            title={`Dekor ${p.decor}`}
            aria-label={`Dekor ${p.decor}`}
            aria-pressed={p.key === now}
            style={{ background: paletteColor(p.key) }}
            onClick={() => take(p.key)}
          />
        ))}
      </div>
      {now ? (
        <>
          <Note>Klikejte v kresbě na dílce. Esc nebo druhý klik na vzorek skončí.</Note>
          <div class="cm-tlac">
            <Act testid="cm-paint-all" run={() => whole('cabinet')}>
              Obarvit celý kus
            </Act>
            {fronts && (
              <Act testid="cm-paint-fronts" run={() => whole('fronts')}>
                Jen čela
              </Act>
            )}
          </div>
        </>
      ) : (
        <Note>Vyberte dekor a pak klikejte v kresbě na dílce.</Note>
      )}
    </Section>
  );
}

export const MaterialsPage = ({ x }: { x: MenuCtx }) => (
  <>
    {menuKind(x.c) === 'skrin' ? (
      <div class="cm-dnes">
        <Common x={x} />
      </div>
    ) : (
      <PieceMaterials x={x} />
    )}
    <Paint x={x} />
    {x.c.kind !== 'table' && (
      <Row
        testid="cm-set-rozpeti"
        name="Rozpětí polic"
        pic="policeN"
        note="kdy program upozorní na průhyb"
        run={() => openMenuPage(x.s, x.c, 'rozpeti', 'nastavit')}
      />
    )}
  </>
);

/** Rozpětí polic: největší délka bez podpory podle materiálu; platí pro celý projekt. */
export function SpansPage({ x: { s } }: { x: MenuCtx }) {
  const own = s.model.project.shelfSpans;
  const rules = own ?? SHELF_SPANS;
  const set = (i: number, maxSpan: number) =>
    s.run('cabinet.setShelfSpans', { rules: rules.map((r, k) => (k === i ? { ...r, maxSpan } : r)) });
  const name = (r: (typeof rules)[number]) => {
    const n = SHELF_MATERIAL_NAMES[r.material];
    return `${n.charAt(0).toUpperCase()}${n.slice(1)} ${r.thickness}`;
  };
  return (
    <>
      <Section title="Největší délka bez podpory">
        <div class="cp-row3">
          {rules.map((r, i) => (
            <Num
              key={`${r.material}-${r.thickness}`}
              label={name(r)}
              testid={`cm-span-${r.material}-${r.thickness}`}
              value={r.maxSpan}
              on={(v) => set(i, v)}
            />
          ))}
        </div>
      </Section>
      <Note>Delší polici program označí a poradí příčku nebo konzoli. Tabulka platí pro celý projekt.</Note>
      {own && (
        <div class="cm-tlac">
          <Act testid="cm-span-reset" run={() => s.run('cabinet.setShelfSpans', { rules: null })}>
            Výchozí hodnoty
          </Act>
        </div>
      )}
    </>
  );
}
