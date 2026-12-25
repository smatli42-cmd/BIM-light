// Porovnání zaměření s ČÚZK (maketa DX4): body nad snímkem, sloupečky rozdílů, starý výškový systém a body mimo.
import { useState } from 'preact/hooks';
import {
  accepted,
  compareWith,
  excluded,
  withHeight,
  type Compared,
  type SurveyPoint,
} from '@bim-light/core';
import { Button } from '../kit/Button.tsx';
import { Meters, Note, Value } from './parts.tsx';
import { bodu, signed } from './survey-answers.ts';
import type { SurveyWork } from './survey-work.ts';
import { AroundBox } from './SurveySource.tsx';
import { SurveyMap, useBox } from './SurveyMap.tsx';

const memo = new WeakMap<readonly SurveyPoint[], { ground: unknown; shift: number; c: Compared | null }>();

/** Porovnání pro stejné body se počítá jednou. */
export function comparedOf(w: SurveyWork): Compared | null {
  const [known, grids] = [memo.get(w.points), w.grids.length];
  if (known?.ground === grids && known.shift === w.shiftZ) return known.c;
  const c = w.ground ? compareWith(w.points, w.ground, w.shiftZ) : null;
  memo.set(w.points, { ground: grids, shift: w.shiftZ, c });
  return c;
}

const [WIDE, FROM, COUNT] = [0.1, -1.3, 28];

function Histogram({ c }: { c: Compared }) {
  const { box, size } = useBox();
  const [w, h] = size;
  const bins = Array.from({ length: COUNT }, () => 0);
  for (const { d } of c.diffs) {
    const i = Math.min(COUNT - 1, Math.max(0, Math.floor((d - FROM) / WIDE)));
    bins[i] = (bins[i] ?? 0) + 1;
  }
  const most = Math.max(...bins);
  const x = (d: number) => 40 + ((d - FROM) / (COUNT * WIDE)) * (w - 80);
  const colour = (d: number) => (Math.abs(d) <= 0.3 ? 'ok' : d > 0 ? 'up' : 'down');
  return (
    <div class="tw-hist" ref={box} data-testid="survey-hist">
      <svg width={w} height={h} role="img" aria-label="Kolik bodů se liší od ČÚZK o kolik">
        <text x="40" y="24" class="start">Kolik bodů se liší od ČÚZK o kolik</text>
        <path class="axis" d={`M40 ${h - 34}H${w - 40}`} />
        {bins.map((n, i) => {
          const tall = Math.max(5, (n / most) * (h - 82));
          const d = FROM + (i + 0.5) * WIDE;
          return n ? (
            <rect key={i} class={`tw-diff ${colour(d)}`} x={x(FROM + i * WIDE) + 1.5} y={h - 34 - tall} width={Math.max(2, (w - 80) / COUNT - 3)} height={tall} rx="2">
              <title>{bodu(n)}</title>
            </rect>
          ) : null;
        })}
        {[-1, -0.5, 0, 0.5, 1].map((d) => (
          <g key={d}>
            <path class="tick" d={`M${x(d)} ${h - 34}v5`} />
            <text x={x(d)} y={h - 13}>{signed(d, 1)} m</text>
          </g>
        ))}
      </svg>
    </div>
  );
} // prettier-ignore

/** Celý soubor je výš nebo níž: návrh posunu. Nic se neposune samo. */
export function ShiftOffer({ w, c }: { w: SurveyWork; c: Compared }) {
  const [by, setBy] = useState(-c.median);
  if (c.verdict === 'ok' || w.shiftKept) return null;
  return (
    <>
      <h5 data-testid="survey-shift-title">
        Celý soubor je asi o {signed(Math.abs(c.median)).slice(1)} m {c.median > 0 ? 'výš' : 'níž'}
      </h5>
      <Value label="Obvyklý rozdíl">{signed(c.median)} m</Value>
      {c.verdict === 'jadran' ? (
        <Note kind="warn" icon="tpl-warn">
          <b>Nejspíš starý výškový systém Jadran.</b> Bývá o 0,35 až 0,42 m výš než dnešní Bpv.
        </Note>
      ) : (
        <Note kind="warn" icon="tpl-warn">
          <b>Výšky mohou být místní,</b> nebo se terén od měření ČÚZK změnil.
        </Note>
      )}
      <label class="tw-row">
        <span>Posunout o</span>
        <Meters value={by} digits={2} testid="survey-shift" label="O kolik výšky posunout" set={setBy} />
      </label>
      <div class="ter-btns">
        <Button kind="primary" testid="survey-shift-do" onClick={() => w.setEdge({ shiftZ: w.shiftZ + by, shiftKept: true })}>
          Posunout soubor
        </Button>
        <Button testid="survey-shift-keep" onClick={() => w.setEdge({ shiftKept: true })}>
          Nechat
        </Button>
      </div>
      <p class="tw-hint">Nejdřív se zeptej geodeta. Posun jde kdykoli vrátit.</p>
    </>
  );
} // prettier-ignore

/** Provedený posun a cesta zpět. */
export function ShiftDone({ w }: { w: SurveyWork }) {
  if (!w.shiftZ) return null;
  return (
    <>
      <Note kind="ok" icon="tpl-ok">
        <b>Výšky celého souboru jsou posunuté o {signed(w.shiftZ)} m.</b>
      </Note>
      <div>
        <Button testid="survey-shift-back" onClick={() => w.setEdge({ shiftZ: 0, shiftKept: false })}>
          Vrátit výšky ze souboru
        </Button>
      </div>
    </>
  );
}

function Outlier({ w, index, d }: { w: SurveyWork; index: number; d: number }) {
  const [writing, setWriting] = useState(false);
  const p = w.points[index] as SurveyPoint;
  return (
    <div class="tw-box" data-testid="survey-outlier">
      <b>
        {p.no ? `Bod ${p.no}` : 'Bod bez čísla'}: {signed(d)} m
      </b>
      {writing ? (
        <Meters value={p.z ?? 0} digits={2} testid="survey-outlier-z" label="Správná výška bodu" set={(z) => w.decide([index], (q) => withHeight(q, z))} />
      ) : (
        <div class="ter-btns">
          <Button small onClick={() => setWriting(true)}>Opravit</Button>
          <Button small onClick={() => w.decide([index], excluded)}>Vynechat</Button>
          <Button small onClick={() => w.decide([index], accepted)}>Je správně</Button>
        </div>
      )}
    </div>
  );
} // prettier-ignore

function Verdict({ w, c }: { w: SurveyWork; c: Compared }) {
  const far = c.diffs.filter((x) => c.outliers.includes(x.index) && !w.points[x.index]?.checked);
  if (c.verdict !== 'ok' && !w.shiftKept) return <ShiftOffer key={c.median} w={w} c={c} />;
  return (
    <>
      <h5 data-testid="survey-verdict">
        {far.length ? `${bodu(far.length)} ${far.length > 1 && far.length < 5 ? 'jsou' : 'je'} mimo` : c.verdict === 'ok' ? 'Sedí' : 'Rozdíl necháváš'}
      </h5>
      <Value label="Obvyklý rozdíl" testid="survey-median">{signed(c.median)} m</Value>
      <Value label="Mimo ±0,3 m">{bodu(c.over.d03)}</Value>
      {!far.length && c.verdict === 'ok' && (
        <Note kind="ok" icon="tpl-ok">Výšky i poloha odpovídají. Není co řešit.</Note>
      )}
      <ShiftDone w={w} />
      {far.slice(0, 20).map((x) => <Outlier key={x.index} w={w} index={x.index} d={x.d} />)}
      {far.length > 0 && <p class="tw-hint">Může jít o obrubník, šachtu nebo výkop. Rozhodneš ty.</p>}
    </>
  );
} // prettier-ignore

export function CompareTab({ w }: { w: SurveyWork }) {
  const c = comparedOf(w);
  return (
    <>
      <div class="tw-left">
        <h5>Proti čemu kontroluji</h5>
        <Note icon="info">
          <b>ČÚZK je jen kontrola.</b> Má přesnost 0,2 až 0,3 m. Rozdíl neznamená chybu geodeta: terén se mohl od měření
          z letadla změnit.
        </Note>
        <Note icon="info">Bez internetu se porovnání přeskočí. Zůstane kontrola proti sousedním bodům.</Note>
        <AroundBox w={w} />
      </div>
      {c ? (
        <div class="tw-mid">
          <div class="tw-top map">
            <SurveyMap w={w} compared={c} />
          </div>
          <Histogram c={c} />
        </div>
      ) : (
        <div class="tw-map">
          <p class="tw-map-empty">
            {w.hasAround ? 'Do terénu zatím nejsou aspoň tři body, není co porovnat.' : 'Porovnání se ukáže, až bude okolí z ČÚZK.'}
          </p>
        </div>
      )}
      <div class="tw-right keep">{c && <Verdict w={w} c={c} />}</div>
    </>
  );
} // prettier-ignore
