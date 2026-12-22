// Sekce Rozměry a tvar (u střešního okna Rozměr a kód) a Rám a křídlo (u dveří Zárubeň, křídlo a práh).
import type { WindowShapeKind, WindowType } from '@bim-light/core';
import { Row, Seg } from '../../field-picture/parts.tsx';
import { shapeTile } from '../../window-picture/tiles.ts';
import { ColorPick, PickOrText } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Choice, Num, type TypeCtx } from './controls.tsx';
import type { Patch } from './fields.ts';
import { FRAME_COLORS, FRAME_MATERIALS, hasSolidLeaf, ROOF_CODES, SHAPES, sizeOfCode } from './options.ts';
import { frameSum, sizeSum } from './summary.ts';

/** Nový tvar: vzepětí a vyšší strana zůstanou, když je tvar používá. */
export function shapePatch(t: WindowType, kind: WindowShapeKind): Patch {
  const old = t.shape;
  const rise = 'rise' in old && old.rise > 0 ? old.rise : Math.round(Math.min(t.width, t.height) / 50) * 10;
  if (kind === 'segment') return { shape: { kind, rise } };
  if (kind === 'slope') return { shape: { kind, rise, high: 'high' in old ? old.high : 'left' } };
  return { shape: { kind } };
}

/** Rozměrový kód vyplní i otvor: rám podle kódu + spára po obou stranách. */
export function codePatch(t: WindowType, code: string): Patch {
  const s = sizeOfCode(code);
  const size = s ? { width: s.width + 2 * t.joint, height: s.height + 2 * t.joint } : {};
  return { ...size, roof: { code: code.trim() } };
}

function ShapeFields({ c }: { c: TypeCtx }) {
  const { shape } = c.t;
  return (
    <>
      <Choice
        c={c}
        id="shape"
        label="Tvar horní hrany"
        k="rise"
        v="el"
        cols={5}
        options={SHAPES}
        value={shape.kind}
        draw={shapeTile}
        patch={(kind) => shapePatch(c.t, kind)}
      />
      {(shape.kind === 'segment' || shape.kind === 'slope') && <Num c={c} id="rise" />}
      {shape.kind === 'slope' && (
        <Row label="Vyšší strana" k="rise" v="el" box>
          <Seg
            label="Vyšší strana"
            testid="tf-high"
            options={[
              ['left', 'vlevo'],
              ['right', 'vpravo'],
            ]}
            value={shape.high}
            onPick={(high) => c.set({ shape: { ...shape, high } })}
          />
        </Row>
      )}
    </>
  );
}

function RoofCode({ c }: { c: TypeCtx }) {
  return (
    <Row label="Rozměrový kód" k="w h" v="el" box>
      <PickOrText
        testid="tf-code"
        value={c.t.roof?.code ?? ''}
        options={ROOF_CODES.map((k) => {
          const s = sizeOfCode(k);
          return [k, s ? `${k} · ${s.width} × ${s.height}` : k] as const;
        })}
        other="Jiný kód…"
        onPick={(code) => c.set(codePatch(c.t, code))}
      />
    </Row>
  );
}

export const sizeSection = (c: TypeCtx): TypeSection => ({
  id: 'dims',
  icon: 'dimension',
  title: c.t.roof ? 'Rozměr a kód' : 'Rozměry a tvar',
  sum: sizeSum(c.t),
  view: 'el',
  keys: 'w h sill joint rise',
  body: () => (
    <>
      {c.t.roof && <RoofCode c={c} />}
      <Num c={c} id="width" />
      <Num c={c} id="height" />
      <Num c={c} id="sill" />
      <Num c={c} id="joint" />
      {!c.t.roof && <ShapeFields c={c} />}
    </>
  ),
});

export const frameSection = (c: TypeCtx): TypeSection => ({
  id: 'frame',
  icon: 'rect',
  title: c.t.kind === 'door' ? 'Zárubeň, křídlo a práh' : 'Rám a křídlo',
  sum: frameSum(c.t),
  view: 'el',
  keys: 'fw fd sash leaf thr color',
  body: () => (
    <>
      <Num c={c} id="frameW" />
      <Num c={c} id="frameD" />
      <Num c={c} id="sash" />
      {c.t.kind === 'door' && <Num c={c} id="leaf" />}
      {c.t.kind === 'door' && !hasSolidLeaf(c.t.grid) && (
        <p class="fp-note">Tloušťka platí pro plné křídlo, prosklené má tloušťku podle rámu.</p>
      )}
      {c.t.kind === 'door' && <Num c={c} id="threshold" />}
      <Row label="Barva rámu" k="color" v="d3" box>
        <ColorPick
          testid="tf-color"
          value={c.t.frame.color}
          options={FRAME_COLORS}
          onPick={(color) => c.set({ frame: { color } })}
        />
      </Row>
      <Row label="Materiál rámu" k="color" v="d3" box>
        <PickOrText
          testid="tf-material"
          value={c.t.frame.materialName}
          options={FRAME_MATERIALS}
          other="Jiný materiál…"
          onPick={(materialName) => c.set({ frame: { materialName } })}
        />
      </Row>
    </>
  ),
});
