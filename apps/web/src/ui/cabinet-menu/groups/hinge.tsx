// Druh pantu a strana závěsu čel ve výběru (připomínka uživatele 2026-12-27: „kde je nastavení typu pantu“). Druh je
// hned pod dvířky ve skupině Čela, obojí v Nastavit u přihrádky s čelem. Působí jako dvířka: na vybranou přihrádku
// nebo čelo, bez výběru na celou skříň.
import { frontFields, isLookFront, type DoorHinge, type FrontField } from '@bim-light/core';
import { each } from '../../cabinet-editor/editor-actions.ts';
import { allFronts, frontsAt, type MenuCtx } from '../ctx.ts';
import { Grid, GroupTile, Section, Tabs } from '../parts.tsx';
import { setFront } from '../targets-fronts.ts';
import { FnTile, PANT, SEATS } from './look.tsx';

export const HINGES = [
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
  ['top', 'Nahoře'],
  ['bottom', 'Dole'],
] as const;

/** Pole s dvířky nebo zásuvkami ve výběru; za posuvnými dveřmi žádná, ta pant nemají. */
function hinged({ c }: MenuCtx): readonly FrontField[] {
  if (c.sliding) return [];
  const at = frontsAt(c) ?? allFronts(c) ?? [];
  return frontFields(c).filter(
    (f) => isLookFront(f.cell) && at.some((p) => p.fronts === f.fronts && p.path.join() === f.path.join()),
  );
}

function change(x: MenuCtx, label: string, all: readonly FrontField[], patch: Record<string, unknown>) {
  if (!all.length) return x.s.toast('Pant mají dvířka a zásuvky. Nejdřív je dejte přihrádce.');
  const paths = all.map((f) => f.path);
  each(x.s, label, paths, (path) => {
    const f = all.find((q) => q.path === path) as FrontField;
    setFront(x, { path, fronts: f.fronts }, patch);
  });
}

/** Druh pantu třemi obrázky; bez dvířek zůstane na místě, aby dlaždice pod ním neuskočily. */
export function HingeKinds({ x }: { x: MenuCtx }) {
  const all = hinged(x);
  return (
    <Section title={PANT}>
      <Grid>
        {SEATS.map(([id, overlay]) => (
          <FnTile
            key={id}
            id={id}
            on={all.length > 0 && all.every((f) => (f.cell.overlay ?? 'full') === overlay)}
            run={() => change(x, 'Druh pantu', all, { overlay })}
          />
        ))}
      </Grid>
    </Section>
  );
}

/** Čelo vybrané přihrádky v Nastavit: druh a strana pantu, styl a úchytka. Otevřená přihrádka nic. */
export function SpaceFront({ x }: { x: MenuCtx }) {
  const all = hinged(x);
  if (!all.length) return null;
  const doors = all.filter((f) => f.cell.front === 'door');
  const side = doors[0]?.cell.hinge ?? 'left';
  const same = doors.every((f) => (f.cell.hinge ?? 'left') === side);
  return (
    <>
      <HingeKinds x={x} />
      {doors.length > 0 && (
        <Section title="Strana pantu">
          <Tabs
            testid="cm-space-hinge"
            label="Strana pantu"
            value={(same ? side : '') as DoorHinge}
            items={HINGES}
            on={(hinge) => change(x, 'Strana pantu', doors, { hinge })}
          />
        </Section>
      )}
      <Section title="Vzhled čela">
        <Grid>
          <GroupTile x={x} g="vzhled" />
          <GroupTile x={x} g="uchytky" />
        </Grid>
      </Section>
    </>
  );
}
