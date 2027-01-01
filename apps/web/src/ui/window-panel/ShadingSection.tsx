// Sekce Stínění info panelu okna (docs/navrh-venkovni-zaluzie.md, Jak se to ovládá): druh, provedení a vzhled venkovní
// žaluzie, spočítaný kastlík s obrázkem a „Použít na“ fasádu nebo celý typ. Vše jde příkazem window.setShading.
import {
  depthOffer,
  offerText,
  SHADING_MOUNT_NAMES,
  shadingDetail,
  shadingOf,
  type Id,
  type Opening,
  type ShadingOptions,
  type WindowShading,
} from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { lightFacade } from '../../session/facade-lit.ts';
import type { Session } from '../../session/session.ts';
import { mm } from '../field-picture/drawing.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { Btn, LinkBtn, Pick, Row, Stack, Value } from '../field-picture/parts.tsx';
import { Figure } from '../field-picture/Preview.tsx';
import { useActiveField } from '../field-picture/FieldScope.tsx';
import { ColorPick } from '../type-editor/shell/inputs.tsx';
import { shadingPicture } from '../window-picture/shading.ts';
import type { PanelSection } from './parts.tsx';
import { common } from './pieces.ts';
import { ShadingBoxFields } from './ShadingBoxFields.tsx';
import { CONTROLS, KINDS, RAILS, codeOf, COLORS, effect } from './shading-values.ts';
import { shadingSum, shownShading, valueOf, wholeSetting, type Shown } from './shading-values.ts';

export type SetShading = (p: { [K in keyof ShadingOptions]?: ShadingOptions[K] | null }) => void;
interface Props {
  readonly s: Session;
  readonly ops: readonly Opening[];
  readonly x: Shown;
  readonly set: SetShading;
}

/** Co by žaluzie u vybraného okna udělala, ještě než ji uživatel dá; když nejde, proč a co místo toho. */
function Before({ s, op, set }: { s: Session; op: Opening; set: SetShading }) {
  const params = { openingIds: [op.id], shading: { kind: 'Z-90' } };
  const m = s.editor.preview('window.setShading', params);
  const next = m?.openings[op.id];
  const d = m && next && shadingDetail(m, next);
  if (d)
    return (
      <p class="fp-note" data-testid="shading-before">
        Žaluzie Z-90: {effect(d)}
      </p>
    );
  const exposed = { kind: 'Z-90', mount: 'exposed' } as const;
  const other = s.editor.preview('window.setShading', { openingIds: [op.id], shading: exposed });
  const o = other?.openings[op.id];
  const e = other && o && shadingDetail(other, o);
  const tight = op.fill && shadingOf(s.model, { ...op, fill: { ...op.fill, shading: { kind: 'Z-90' } } });
  const offer = tight && depthOffer(tight);
  if (!e && !offer) return null;
  return (
    <>
      <p class="fp-note" data-testid="shading-before">
        Kastlík se před nosnou stěnu nevejde{offer ? `: ${offerText(tight, offer)}` : ''}. {e && effect(e)}
      </p>
      {offer && (
        <Btn testid="shading-depth" kind="wide" onClick={() => set({ kind: 'Z-90', boxDepth: offer.depth })}>
          Žaluzie Z-90, hloubka {mm(offer.depth)}
        </Btn>
      )}
      {e && (
        <Btn testid="shading-exposed" kind="wide" onClick={() => set(exposed)}>
          Přiznaný kastlík v ostění
        </Btn>
      )}
    </>
  );
}

function Look({ x, set }: Props) {
  const color = valueOf(x, 'color');
  const pick = (key: 'rails' | 'control', label: string, options: typeof RAILS) => {
    const v = valueOf(x, key);
    return (
      <Row label={label} k={`sh${key}`}>
        <Pick
          testid={`shading-${key}`}
          value={v ?? ''}
          mixed={v === null}
          options={options}
          onPick={(to) => set({ [key]: to })}
        />
      </Row>
    );
  };
  return (
    <>
      <Row label="Stažení" k="shrails">
        <NumField
          testid="shading-drawn"
          unit="%"
          value={valueOf(x, 'drawn')}
          onSet={(drawn) => set({ drawn })}
        />
      </Row>
      {pick('rails', 'Vodicí lišty', RAILS)}
      <Row label="Barva" box>
        <ColorPick
          testid="shading-color"
          value={color ?? '#ffffff'}
          options={COLORS.map(([hex, code, name]) => [hex, `${code} ${name}`] as const)}
          onPick={(to) => set({ color: to, colorRef: codeOf(to) })}
        />
      </Row>
      {pick('control', 'Ovládání', CONTROLS)}
    </>
  );
}

/** Kastlík: obrázek s mírami a výsledek výpočtu. */
function Result({ x }: { x: Shown }) {
  const field = useActiveField();
  const [d] = x.details;
  if (!d) return null;
  const { box: b } = d;
  return (
    <>
      <div class="shading-pic" data-testid="shading-picture">
        <Figure svg={shadingPicture(d)} keys={field?.keys ?? []} />
      </div>
      <p class="fp-note" data-testid="shading-effect">
        {effect(d)}
      </p>
      <Value label="Šířka stínění" testid="shading-width">
        {mm(b.blind[1] - b.blind[0])}
      </Value>
      <Value label="Kastlík výška × délka" k="shheight" testid="shading-box">
        {mm(b.height)} × {mm(b.length[1] - b.length[0])}
      </Value>
    </>
  );
}

const windowsText = (n: number) => `Okna této fasády (${n})`;

/** Totéž nastavení na celou fasádu nebo typ; okna fasády se pod kurzorem předem zvýrazní. */
function ApplyTo({ s, op, setting }: { s: Session; op: Opening; setting: WindowShading }) {
  useEffect(() => () => lightFacade(s, null), []);
  const q = s.editor.query('window.facade', { openingId: op.id });
  const ids = q.ok ? (q.data as { ids: Id[] }).ids : [];
  const typeId = op.fill?.typeId ?? '';
  const type = s.model.windowTypes[typeId];
  const same = Object.values(s.model.openings).filter((o) => o.fill?.typeId === typeId).length;
  const off = () => lightFacade(s, null);
  return (
    <Stack label="Použít na">
      <span
        class="shading-apply"
        onMouseEnter={() => lightFacade(s, ids)}
        onMouseLeave={off}
        onFocusCapture={() => lightFacade(s, ids)}
        onBlurCapture={off}
      >
        <Btn
          testid="shading-facade"
          kind="wide"
          title="Okna obvodových stěn stejného směru ve všech podlažích"
          disabled={ids.length < 2}
          onClick={() => (
            off(),
            s.run('window.setShading', { facadeOf: op.id, shading: wholeSetting(setting, true) })
          )}
        >
          {windowsText(ids.length)}
        </Btn>
      </span>
      <Btn
        testid="shading-type"
        kind="wide"
        title="Uloží se do typu; kusy typu ztratí vlastní úpravy stínění"
        onClick={() =>
          s.run('window.setShading', { typeId, shading: wholeSetting(setting, false), byType: true })
        }
      >
        Celý typ {type?.mark} ({same})
      </Btn>
    </Stack>
  );
}

function Mount({ x, set }: Props) {
  const own = common(x.settings.map((w) => w?.mount ?? 'auto'));
  const auto = common(x.details.map((d) => d.box.auto));
  return (
    <Row label="Provedení">
      <Pick
        testid="shading-mount"
        value={own ?? ''}
        mixed={own === null}
        options={[
          ['auto', auto ? `${SHADING_MOUNT_NAMES[auto]} (podle stěny)` : 'podle stěny'],
          ...Object.entries(SHADING_MOUNT_NAMES),
        ]}
        onPick={(v) => set({ mount: v === 'auto' ? null : (v as keyof typeof SHADING_MOUNT_NAMES) })}
      />
    </Row>
  );
}

function Body(p: Props) {
  const { s, ops, x, set } = p;
  const [more, setMore] = useState(false);
  const kind = common(x.settings.map((w) => w?.kind ?? 'none'));
  const [op] = ops;
  const [setting] = x.settings;
  const ids = ops.map((o) => o.id);
  return (
    <>
      <Row label="Stínění" k="shkind">
        <Pick
          testid="shading-kind"
          value={kind ?? ''}
          mixed={kind === null}
          options={KINDS}
          onPick={(v) =>
            v === 'none'
              ? s.run('window.setShading', { openingIds: ids, shading: null })
              : set({ kind: v as WindowShading['kind'] })
          }
        />
      </Row>
      {kind === 'none' && op && ops.length === 1 && <Before s={s} op={op} set={set} />}
      {kind !== 'none' && kind !== null && (
        <>
          <Mount {...p} />
          {ops.length === 1 && <Result x={x} />}
          <Look {...p} />
          <LinkBtn testid="shading-more" icon="pen" onClick={() => setMore(!more)}>
            {more ? 'Skrýt míry kastlíku' : 'Míry kastlíku…'}
          </LinkBtn>
          {more && <ShadingBoxFields s={s} x={x} set={set} />}
          {ops.length === 1 && op && setting && <ApplyTo s={s} op={op} setting={setting} />}
        </>
      )}
      {x.own && (
        <LinkBtn
          testid="shading-by-type"
          onClick={() => s.run('window.setShading', { openingIds: ids, byType: true })}
        >
          Vrátit podle typu
        </LinkBtn>
      )}
    </>
  );
}

export function shadingSection(s: Session, ops: readonly Opening[]): PanelSection {
  const x = shownShading(s.model, ops);
  const set: SetShading = (shading) =>
    void s.run('window.setShading', { openingIds: ops.map((o) => o.id), shading });
  return {
    id: 'shading',
    icon: 'shading',
    title: 'Stínění',
    sum: shadingSum(x),
    body: <Body s={s} ops={ops} x={x} set={set} />,
  };
}
