// Nastavit grafiku na dílci (atyp A6): co ukazuje, provedení, velikost, strana a řídicí kóty od hrany nebo od osy.
import {
  boardFace,
  graphicDepth,
  graphicEdges,
  graphicCentre,
  graphicLabel,
  graphicSides,
  MILL_TOOL,
  SYMBOL_KEYS,
  SYMBOLS,
  TECHNIQUES,
  TEXT_COLOR,
  type GraphicFitting,
} from '@bim-light/core';
import { uploadAsset } from '../../session/graphic-upload.ts';
import { movingGraphic } from '../../session/graphic-draft.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { sideName } from '../item-place/face-names.ts';
import { take } from '../item-place/take.ts';
import { InkField, Techniques, TextField } from './graphic-parts.tsx';
import { Act, Grid, Note, Section, Tile } from './parts.tsx';
import { upper } from './selection.ts';
import type { FittingCtx } from './set-fitting.tsx';

type P = Omit<FittingCtx, 'f'> & { readonly f: GraphicFitting };

/** Co grafika ukazuje: jiný piktogram, text nebo soubor. */
function What({ x: { s }, f, tid, upd }: P) {
  const src = f.graphic.source;
  if (src.kind === 'text')
    return (
      <Section title="Text">
        <TextField tid={tid} value={src.text} on={(text) => upd({ text })} />
      </Section>
    );
  if (src.kind === 'symbol')
    return (
      <Section title="Piktogram">
        <Grid>
          {SYMBOL_KEYS.map((k) => (
            <Tile
              key={k}
              testid={`${tid}-symbol-${k}`}
              name={upper(SYMBOLS[k].name)}
              pic={`gr_${k}`}
              on={k === src.symbol}
              run={() => upd({ symbol: k })}
            />
          ))}
        </Grid>
      </Section>
    );
  const swap = async () => {
    const assetId = await uploadAsset(s);
    if (assetId) upd({ assetId });
  };
  const list = Object.values(s.model.assets).map((a) => [a.id, a.name] as const);
  const lost = !s.model.assets[src.assetId];
  return (
    <Section title="Soubor">
      <Select
        label="Obrázek"
        testid={`${tid}-asset`}
        value={src.assetId}
        items={[...(lost ? [[src.assetId, graphicLabel(s.model, f.graphic)] as const] : []), ...list]}
        on={(assetId) => upd({ assetId })}
      />
      <div class="cm-tlac">
        <Act testid={`${tid}-upload`} run={() => void swap()}>
          Nahrát jiný soubor
        </Act>
      </div>
    </Section>
  );
}

function Sizes({ x: { s }, f, tid, upd }: P) {
  const g = f.graphic;
  const rule = TECHNIQUES[g.technique];
  const num = (key: 'width' | 'height' | 'depth' | 'tool', label: string, value: number) => (
    <Num label={label} testid={`${tid}-${key}`} of={f.id} value={value} on={(v) => upd({ [key]: v })} />
  );
  const ink =
    g.source.kind === 'symbol'
      ? SYMBOLS[g.source.symbol].color
      : g.source.kind === 'text'
        ? TEXT_COLOR
        : null;
  const png = g.source.kind === 'asset' && s.model.assets[g.source.assetId]?.kind === 'png';
  return (
    <Section title="Rozměry">
      <div class="cp-row3">
        {num('width', 'Šířka', g.width)}
        {num('height', 'Výška', g.height)}
        <Num
          label="Natočení"
          testid={`${tid}-angle`}
          of={f.id}
          unit="°"
          value={g.angle ?? 0}
          on={(angle) => upd({ angle })}
        />
      </div>
      {rule.depth && (
        <div class="cp-row3">
          {num('depth', g.technique === 'lettering' ? 'Tloušťka' : 'Hloubka', graphicDepth(g))}
          {g.technique === 'mill' && num('tool', 'Fréza ø', g.tool ?? MILL_TOOL)}
        </div>
      )}
      {rule.color && !png && (
        <InkField tid={tid} own={g.color ?? null} first={ink} on={(color) => upd({ color })} />
      )}
    </Section>
  );
}

const H = [
  ['left', 'Zleva'],
  ['center', 'Od osy'],
  ['right', 'Zprava'],
] as const;
const V = [
  ['top', 'Shora'],
  ['center', 'Od osy'],
  ['bottom', 'Zdola'],
] as const;

/** Řídicí kóty; změna hrany, od které se měří, grafikou nehne. */
function Dims({ f, b, tid, upd }: P) {
  const [face, g] = [boardFace(b, f.side), f.graphic];
  const [e, mid] = [graphicEdges(face, g), graphicCentre(face, g)];
  const dx = { left: { left: e.left }, right: { right: e.right }, center: { centerX: mid.x - face.w / 2 } };
  const dy = { top: { top: e.top }, bottom: { bottom: e.bottom }, center: { centerY: mid.y - face.h / 2 } };
  const { x, y } = g.at;
  const gap = (key: 'x' | 'y', at: { from: string; mm: number }, centre: string) => (
    <Num
      label={at.from === 'center' ? 'Posun' : 'Mezera'}
      testid={`${tid}-${key}`}
      of={`${f.id}:${at.from}`}
      value={at.mm}
      on={(v) => upd({ [at.from === 'center' ? centre : at.from]: v })}
    />
  );
  return (
    <div class="cp-row2 cm-popis">
      <Select
        label="Vodorovně"
        testid={`${tid}-from-x`}
        value={x.from}
        items={H}
        on={(k) => upd(dx[k as keyof typeof dx])}
      />
      {gap('x', x, 'centerX')}
      <Select
        label="Svisle"
        testid={`${tid}-from-y`}
        value={y.from}
        items={V}
        on={(k) => upd(dy[k as keyof typeof dy])}
      />
      {gap('y', y, 'centerY')}
    </div>
  );
}

/** Strana desky, řídicí kóty a přesun. */
function Where(p: P) {
  const { x, f, b, tid, upd } = p;
  const { s, c } = x;
  const again = () => {
    const job = movingGraphic(f);
    take(s, c, { tile: '', template: '', name: 'Přesunout jinam', params: {}, face: null, job });
  };
  return (
    <Section title="Kde je">
      <Select
        label="Strana dílce"
        testid={`${tid}-side`}
        value={f.side}
        items={graphicSides(b).map((q) => [q, sideName(c, b, q)] as const)}
        on={(side) => upd({ side })}
      />
      <Dims {...p} />
      <div class="cm-tlac">
        <Act testid={`${tid}-center-x`} run={() => upd({ centerX: 0 })}>
          Na střed vodorovně
        </Act>
        <Act testid={`${tid}-center-y`} run={() => upd({ centerY: 0 })}>
          Na střed svisle
        </Act>
        <Act testid={`${tid}-move`} run={again}>
          Přesunout jinam
        </Act>
      </div>
      <Note>Grafiku jde i táhnout v pohledu. Mezera se drží, když se deska změní. Alt vypne přichycení.</Note>
    </Section>
  );
}

export function SetGraphic(p: P) {
  const { x, f, tid } = p;
  const { source } = f.graphic;
  // Grafika má vlastní příkaz se stejnými poli.
  const upd: P['upd'] = (patch) =>
    void x.s.run('cabinet.updateGraphic', { cabinetId: x.c.id, graphicId: f.id, ...patch });
  const own = { ...p, upd };
  return (
    <>
      <What {...own} />
      <Sizes {...own} />
      <Techniques
        tid={tid}
        value={f.graphic.technique}
        png={source.kind === 'asset' && x.s.model.assets[source.assetId]?.kind === 'png'}
        on={(technique) => upd({ technique })}
      />
      <Where {...own} />
    </>
  );
}
