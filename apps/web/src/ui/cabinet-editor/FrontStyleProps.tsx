// Styl čela přihrádky v editoru skříně (A3c, navrh-atyp-nabytek-2 kap. A3 bod 5): výběr stylu projektu nebo
// šablony z knihovny (cabinet.setFrontStyle) a úprava stylu – mění všechna čela se stylem (frontStyle.update).
import {
  FRONT_STYLE_TEMPLATES,
  GLASS_KINDS,
  GLASS_NAMES,
  laidSpaces,
  type Cabinet,
  type FrameFrontSpec,
  type FrontStyle,
  type GridPath,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num, Pick } from '../stair/StairFields.tsx';

const STYLED = new Set(['door', 'doors', 'drawers']);
const JOINTS = [
  ['miter', 'pokos 45°'],
  ['butt', 'tupý / na čep'],
] as const;
const INFILLS = [
  ['panel', 'deska'],
  ['glass', 'sklo'],
  ['slats', 'lamely'],
] as const;
const GLASS = GLASS_KINDS.map((k) => [k, GLASS_NAMES[k]] as const);

type Set = (p: Record<string, unknown>) => void;

/** Volby: bez stylu, styly projektu, šablony knihovny (tpl:klíč – styl vznikne při přiřazení). */
function choices(styles: readonly FrontStyle[]): (readonly [string, string])[] {
  const have = new Set(styles.map((x) => x.source?.itemId));
  return [
    ['', 'bez stylu'],
    ...styles.map((x) => [x.id, x.name] as const),
    ...FRONT_STYLE_TEMPLATES.filter((t) => !have.has(t.key)).map(
      (t) => [`tpl:${t.key}`, `${t.name} (knihovna)`] as const,
    ),
  ];
}

function InfillFields({ f, set }: { f: FrameFrontSpec; set: Set }) {
  const i = f.infill;
  return (
    <>
      <Pick
        label="Výplň"
        testid="front-style-infill"
        value={i.kind}
        items={INFILLS}
        on={(infill) => set({ infill })}
      />
      {i.kind === 'glass' && (
        <Pick
          label="Sklo"
          testid="front-style-glass"
          value={i.glass}
          items={GLASS}
          on={(glass) => set({ glass })}
        />
      )}
      {i.kind === 'slats' && (
        <>
          <Num
            label="Šířka lamely (mm)"
            testid="front-style-slat"
            value={i.width}
            on={(v) => set({ slatWidth: v })}
          />
          <Num
            label="Mezera lamel (mm)"
            testid="front-style-gap"
            value={i.gap}
            on={(v) => set({ slatGap: v })}
          />
        </>
      )}
      <Num
        label="Tloušťka výplně (mm)"
        testid="front-style-infill-thickness"
        value={i.thickness}
        on={(infillThickness) => set({ infillThickness })}
      />
    </>
  );
}

function FrameFields({ f, set }: { f: FrameFrontSpec; set: Set }) {
  return (
    <>
      <Num
        label="Svislé vlysy (mm)"
        testid="front-style-stile"
        value={f.stile}
        on={(stile) => set({ stile })}
      />
      <Num
        label="Vodorovné vlysy (mm)"
        testid="front-style-rail"
        value={f.rail}
        on={(rail) => set({ rail })}
      />
      <Pick
        label="Spoj"
        testid="front-style-joint"
        value={f.joint}
        items={JOINTS}
        on={(joint) => set({ joint })}
      />
      {f.joint === 'butt' && (
        <Num label="Čep (mm)" testid="front-style-tenon" value={f.tenon} on={(tenon) => set({ tenon })} />
      )}
      <InfillFields f={f} set={set} />
    </>
  );
}

export function FrontStyleProps({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  const sp = laidSpaces(c).spaces.find((x) => x.path.join() === path.join())?.panel;
  if (!sp || !STYLED.has(sp.front)) return null;
  const styles = Object.values(s.model.frontStyles);
  const style = sp.styleId ? s.model.frontStyles[sp.styleId] : undefined;
  const pick = (v: string) =>
    s.run('cabinet.setFrontStyle', {
      cabinetId: c.id,
      path,
      ...(v.startsWith('tpl:') ? { template: v.slice(4) } : { styleId: v || null }),
    });
  const set: Set = (p) => style && s.run('frontStyle.update', { styleId: style.id, ...p });
  return (
    <fieldset class="ib-sub" data-testid="front-style-props">
      <legend>Styl čela</legend>
      <Pick
        label="Styl"
        testid="front-style-pick"
        value={style?.id ?? ''}
        items={choices(styles)}
        on={pick}
      />
      {style?.kind === 'frame' && <FrameFields f={style} set={set} />}
      {style && <p class="hint">Úprava stylu změní všechna čela s tímto stylem.</p>}
    </fieldset>
  );
}
