// Pole jednoho čela: počet a výšky zásuvek v mm se součtem, rozdělení a u čel nezávislých na přihrádkách i velikost,
// sloučení a hlášky. Mají je stránka Čela a Nastavit čelo.
import {
  drawerFaceHeights,
  frontFieldAt,
  MAX_DRAWERS,
  nodeAt,
  type FrontCell,
  type FrontField,
  type GridSplit,
} from '@bim-light/core';
import { FrontProblems } from '../../cabinet-editor/FrontProps.tsx';
import { Num } from '../../cabinet-panel/fields.tsx';
import { DrawerDepth } from '../../cabinet-panel/space-more.tsx';
import { frontsAt, type FrontAt, type MenuCtx } from '../ctx.ts';
import { Act, Note, Section, Stepper } from '../parts.tsx';
import { setFront, splitFront } from '../targets-fronts.ts';

/** Jediné vybrané pole čel; víc polí najednou nebo nic = null. */
export function oneFront(x: MenuCtx): { at: FrontAt; f: FrontField } | null {
  const all = frontsAt(x.c);
  const at = all?.length === 1 ? all[0] : undefined;
  const f = at && frontFieldAt(x.c, at.path, at.fronts);
  return at && f ? { at, f } : null;
}

/** Výšky čel zásuvek shora dolů; součet hlídá výšku přihrádky. */
function Heights({ x, at, f }: { x: MenuCtx; at: FrontAt; f: FrontField }) {
  const faces = drawerFaceHeights(f);
  const n = faces.length;
  const label = (i: number) =>
    i === n - 1 ? 'Horní zásuvka' : i === 0 ? 'Spodní zásuvka' : `${i + 1}. odspodu`;
  const set = (drawer: number, height: number) =>
    x.s.run('cabinet.setDrawerHeight', {
      ...{ cabinetId: x.c.id, path: at.path, drawer, height },
      ...(at.fronts && { fronts: true }),
    });
  return (
    <Section title="Výšky čel zásuvek">
      <div class="cm-vysky" data-testid="cm-drawer-heights">
        {faces
          .map((h, i) => (
            <Num
              key={i}
              line
              label={label(i)}
              testid={`cm-drawer-${i + 1}`}
              of={`${x.c.id}/${at.path.join('.')}`}
              value={Math.round(h * 10) / 10}
              on={(v) => set(i + 1, v)}
            />
          ))
          .reverse()}
        <p class="cm-soucet">
          <span>Součet čel</span>
          <b data-testid="cm-drawer-sum">{`${Math.round(faces.reduce((a, b) => a + b, 0))} mm`}</b>
        </p>
      </div>
      <Note>
        Součet se nemění: co přidáte jedné zásuvce, ubere se spodní. U spodní se o zbytek dělí ostatní.
      </Note>
    </Section>
  );
}

/** Zásuvky vybraného čela: počet, výšky a délka výsuvu. */
export function DrawerFields({ x }: { x: MenuCtx }) {
  const one = oneFront(x);
  if (one?.f.cell.front !== 'drawers') return null;
  const { at, f } = one;
  const n = drawerFaceHeights(f).length;
  return (
    <>
      <div class="cp-row3">
        <Stepper
          label="Počet zásuvek"
          testid="cm-drawers"
          value={n}
          min={1}
          max={MAX_DRAWERS}
          on={(drawers) => setFront(x, at, { drawers })}
        />
      </div>
      {n > 1 && <Heights x={x} at={at} f={f} />}
      {!at.fronts && (
        <DrawerDepth ctx={x} path={at.path} sp={f.cell as Parameters<typeof DrawerDepth>[0]['sp']} />
      )}
    </>
  );
}

/** Rozdělit čelo spárou bez desky za ním. */
export const SplitFront = ({ x }: { x: MenuCtx }) => (
  <Section title="Rozdělit jen čelo">
    <div class="cm-tlac">
      <Act testid="cm-split-rows" run={() => splitFront('rows').run(x)}>
        Nad sebou
      </Act>
      <Act testid="cm-split-cols" run={() => splitFront('cols').run(x)}>
        Vedle sebe
      </Act>
    </div>
  </Section>
);

/** Nezávislé čelo: velikost, sloučení s vedlejším a nesoulad s vnitřkem. */
export function OwnFront({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const one = oneFront(x);
  if (!one?.at.fronts || !c.fronts) return null;
  const { path } = one.at;
  const base = { cabinetId: c.id, path };
  if (!path.length)
    return <Note>Čelo zakrývá celou skříň. Rozdělte ho, díly pak budou mít vlastní šířku a výšku.</Note>;
  const parent = nodeAt(c.fronts, path.slice(0, -1)) as GridSplit<FrontCell>;
  const even = parent.sizes[path[path.length - 1] as number] == null;
  return (
    <Section title="Čelo nezávislé na přihrádkách">
      <div class="cm-tlac">
        <Act testid="cm-front-merge" run={() => s.run('cabinet.mergeFront', base)}>
          Sloučit s vedlejším
        </Act>
        <Act
          testid="cm-front-even"
          on={even}
          run={() => s.run('cabinet.setFrontSize', even ? { ...base, equal: true } : { ...base, size: null })}
        >
          Rovnoměrně
        </Act>
      </div>
      <FrontProblems c={c} path={path} />
    </Section>
  );
}
