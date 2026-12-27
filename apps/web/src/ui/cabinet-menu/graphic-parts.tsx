// Kousky ovládání grafiky společné pro grafiku v ruce i vybranou: obrázek souboru, provedení, barva a text (atyp A6).
import { assetFine, TECHNIQUES, TEXT_MAX, type Asset, type GraphicTechnique } from '@bim-light/core';
import { Act, Grid, Section, Tile } from './parts.tsx';
import { TECHNIQUE_TILES } from './targets-graphic.ts';

const path = (r: readonly number[]) =>
  r.reduce((t, v, i) => t + (i % 2 ? ` ${v}` : `${i ? 'L' : 'M'}${v}`), '') + 'Z';

/** Kresba nahraného souboru v dlaždici: z ověřených čísel ploch, u PNG obrázek; poškozený záznam jen křížek. */
export function AssetPic({ a }: { a: Asset }) {
  if (!assetFine(a))
    return (
      <svg class="cm-pic" viewBox="0 0 76 60" aria-hidden="true" data-testid="cm-asset-broken">
        <path class="d-hd" fill="none" d="M10 8H66V52H10ZM10 8L66 52M66 8L10 52" />
      </svg>
    );
  const k = Math.min(64 / a.width, 48 / a.height);
  const [w, h] = [a.width * k, a.height * k];
  const [x, y] = [(76 - w) / 2, (60 - h) / 2];
  return (
    <svg class="cm-pic" viewBox="0 0 76 60" aria-hidden="true">
      {a.kind === 'png' ? (
        <image href={a.data} x={x} y={y} width={w} height={h} />
      ) : (
        <g transform={`translate(${x} ${y + h}) scale(${k} ${-k})`}>
          {a.shapes.map((s, i) => (
            <path key={i} fill={s.color} fill-rule="evenodd" d={s.rings.map(path).join('')} />
          ))}
        </g>
      )}
    </svg>
  );
}

export function Techniques(p: {
  tid: string;
  value: GraphicTechnique;
  /** PNG nemá obrysy: jde jen potisk a nálepka. */
  png: boolean;
  on: (t: GraphicTechnique) => void;
}) {
  const keys = Object.keys(TECHNIQUE_TILES) as GraphicTechnique[];
  return (
    <Section title="Provedení">
      <Grid>
        {keys
          .filter((k) => !p.png || TECHNIQUES[k].picture)
          .map((k) => (
            <Tile
              key={k}
              testid={`${p.tid}-tech-${k}`}
              name={TECHNIQUE_TILES[k][0]}
              pic={TECHNIQUE_TILES[k][1]}
              on={k === p.value}
              run={() => p.on(k)}
            />
          ))}
      </Grid>
    </Section>
  );
}

/** Jedna barva místo barev kresby; `own` = nastavená. */
export function InkField(p: {
  tid: string;
  own: string | null;
  /** Barva kresby; null = kresba má víc barev. */
  first: string | null;
  on: (color: string | null) => void;
}) {
  if (!p.own && !p.first)
    return (
      <Act testid={`${p.tid}-color-one`} run={() => p.on('#000000')}>
        Jednou barvou
      </Act>
    );
  return (
    <div class="cp-row2">
      <label class="cp-num">
        <span>Barva</span>
        <input
          type="color"
          data-testid={`${p.tid}-color`}
          value={p.own ?? p.first ?? '#000000'}
          onChange={(e) => p.on(e.currentTarget.value)}
        />
      </label>
      {p.own && (
        <Act testid={`${p.tid}-color-own`} run={() => p.on(null)}>
          Barvy kresby
        </Act>
      )}
    </div>
  );
}

export const TextField = (p: { tid: string; value: string; on: (text: string) => void }) => (
  <label class="cp-num">
    <span>Text</span>
    <input
      class="cp-i"
      data-testid={`${p.tid}-text`}
      autocomplete="off"
      maxLength={TEXT_MAX}
      value={p.value}
      onChange={(e) => p.on(e.currentTarget.value)}
    />
  </label>
);
