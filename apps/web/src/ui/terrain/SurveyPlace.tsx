// Průvodce zaměřením, krok 3 (maketa PR3): sedí to na mapě, výšky proti ČÚZK, poloha domu, napojení a hranice.
import { edgeSection, heightAtJtsk, houseShape, jtskToLocal, surveyTin, toJtsk, type EdgeSection, type Terrain } from '@bim-light/core'; // prettier-ignore
import { cz, Meters, Note, Value } from './parts.tsx';
import { bodu, signed } from './survey-answers.ts';
import type { SurveyWork } from './survey-work.ts';
import { comparedOf, ShiftDone, ShiftOffer } from './SurveyCompare.tsx';
import { SurveyMap, useBox } from './SurveyMap.tsx';
import { AroundBox } from './SurveySource.tsx';

const sections = new WeakMap<Terrain, EdgeSection | null>();
const sectionOf = (t: Terrain | null) => {
  if (!t) return null;
  if (!sections.has(t)) sections.set(t, edgeSection(t));
  return sections.get(t) ?? null;
};

/** Řez hranicí: čárkovaně ČÚZK, plně nový terén. */
function Section({ w }: { w: SurveyWork }) {
  const { box, size } = useBox();
  const [width, height] = size;
  const s = sectionOf(w.terrain);
  if (!s || !s.ground.length)
    return (
      <div class="tw-section" ref={box}>
        <p class="tw-map-empty">Řez napojením se ukáže, až bude okolí z ČÚZK.</p>
      </div>
    );
  const all = [...s.ground, ...s.surface, ...s.points].map((p) => p[1]);
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const kz = (height - 60) / Math.max(high - low, 0.5);
  const x = (d: number) => ((d + 20) / 44) * width;
  const y = (z: number) => height - 20 - (z - low) * kz;
  const line = (list: EdgeSection['ground']) =>
    list.map(([d, z], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)} ${y(z).toFixed(1)}`).join('');
  const smooth = w.blend > 0;
  const zone = x(-Math.min(w.blend, 20));
  return (
    <div class={`tw-section${smooth ? '' : ' step'}`} ref={box} data-testid="survey-section">
      <svg width={width} height={height} role="img" aria-label="Řez hranicí zaměření">
        {smooth && <rect class="zone" x={zone} y="0" width={x(0) - zone} height={height} />}
        <path class="edge" d={`M${x(0)} 0V${height}`} />
        <path class="ground" d={line(s.ground)} />
        <path class="new" d={line(s.surface)} />
        {s.points.map(([d, z], i) => (
          <circle key={i} class="tw-dot" cx={x(d)} cy={y(z)} r="3.4" />
        ))}
        <text x={(x(0) + width) / 2} y="18">zaměření</text>
        <text x={smooth ? zone / 2 : x(-15)} y="18">okolí ČÚZK</text>
        {smooth ? (
          <text class="hot" x={(zone + x(0)) / 2} y="18">přechod {cz(w.blend, w.blend % 1 ? 1 : 0)} m</text>
        ) : (
          <text class="hot end" x={x(0) - 8} y="18" data-testid="survey-step">skok {cz(Math.abs(s.delta), 2)} m</text>
        )}
      </svg>
    </div>
  );
} // prettier-ignore

/** Nejnižší a nejvyšší terén pod domem (m Bpv). */
function underHouse(w: SurveyWork): readonly [number, number] | null {
  const [t, at] = [w.terrain, w.houseAt];
  if (!t || !at) return null;
  const b = houseShape(w.model).box;
  const c = jtskToLocal(w.georef, at);
  const [wide, deep] = b ? [b.x1 - b.x0, b.y1 - b.y0] : [10_000, 10_000];
  const zs = Array.from({ length: 121 }, (_, i) => {
    const p = { x: c.x + ((i % 11) / 10 - 0.5) * wide, y: c.y + (Math.floor(i / 11) / 10 - 0.5) * deep };
    return heightAtJtsk(t, ...toJtsk(w.georef, p));
  }).filter((z): z is number => z !== null);
  return zs.length ? [Math.min(...zs), Math.max(...zs)] : null;
}

function OnMap({ w }: { w: SurveyWork }) {
  const r = w.result;
  const order = r?.reading.order ?? r?.facts.placing?.order ?? 'yx';
  const [at, ext] = [w.houseAt, w.extent];
  const away = at && ext ? Math.max(0, Math.hypot(at[0] - ext.center[0], at[1] - ext.center[1]) - ext.side / 2) : 0; // prettier-ignore
  return (
    <>
      <h5>Sedí to na mapě?</h5>
      <div class="tw-seg" role="radiogroup" aria-label="Pořadí souřadnic v souboru">
        {([['yx', 'Y, X'], ['xy', 'X, Y']] as const).map(([k, t]) => (
          <button type="button" role="radio" key={k} aria-checked={order === k} data-testid={`survey-order-${k}`} onClick={() => w.setOrder(k)}>
            {t}
          </button>
        ))}
      </div>
      {r?.ask ? (
        <Note kind="bad" icon="tpl-warn">
          <b>Body by ležely mimo republiku.</b> Prohozené osy, vrať {order === 'yx' ? 'X, Y' : 'Y, X'}.
        </Note>
      ) : away > 0 ? (
        <Note kind="warn" icon="tpl-warn">
          <b>Dům leží {cz(away, 0)} m mimo zaměření.</b> Zkontroluj polohu projektu.
        </Note>
      ) : (
        <Note kind="ok" icon="tpl-ok">
          {w.kept ? 'Body leží kolem domu.' : 'Dům je uprostřed zaměření, na mapě ho přetáhni na místo.'}
        </Note>
      )}
    </>
  );
} // prettier-ignore

function Left({ w }: { w: SurveyWork }) {
  const { georef: g } = w;
  const [c, r] = [comparedOf(w), underHouse(w)];
  return (
    <div class="tw-left">
      <OnMap w={w} />
      <hr />
      {c && c.verdict !== 'ok' && !w.shiftKept ? (
        <ShiftOffer key={c.median} w={w} c={c} />
      ) : (
        <>
          <h5>Výšky proti ČÚZK</h5>
          {c ? (
            <>
              <Value label="Obvyklý rozdíl" testid="survey-median">{signed(c.median)} m</Value>
              <Value label="Bodů nad 0,5 m">{cz(c.over.d05, 0)}</Value>
              {!w.shiftZ && <p class="tw-hint">Stálý rozdíl kolem 0,4 m by znamenal starý výškový systém Jadran. Program by nabídl přepočet.</p>}
            </>
          ) : (
            <p class="tw-hint">Bez okolí z ČÚZK výšky porovnat nejde.</p>
          )}
          <ShiftDone w={w} />
        </>
      )}
      <hr />
      <h5>Poloha domu</h5>
      <Value label="Počátek projektu Y">{cz(g.sjtskY, 2)} m</Value>
      <Value label="Počátek projektu X">{cz(g.sjtskX, 2)} m</Value>
      <Value label="Natočení k severu">{cz(g.rotationDeg, 0)}°</Value>
      <label class="tw-row">
        <span>±0,000 =</span>
        <Meters value={w.zero} testid="terrain-zero" label="Nadmořská výška ±0,000" set={(m) => w.setZero(m)} />
      </label>
      {r && (
        <p class="tw-hint" data-testid="survey-under">
          Terén u domu má {cz(r[0], 1)} až {cz(r[1], 1)}. Dům se nehne, terén se posadí pod něj.
        </p>
      )}
    </div>
  );
} // prettier-ignore

/** Vznikne z bodů terén? */
export const sectionReady = (w: SurveyWork) => !!w.terrain && !!surveyTin(w.terrain);

function Edge({ w }: { w: SurveyWork }) {
  const own = !!w.ring || !!w.drawing;
  return (
    <>
      <h5>Hranice zaměření</h5>
      <label class="tw-row">
        <span>Obrys</span>
        <select data-testid="survey-outline" value={own ? 'own' : 'hull'} onChange={(e) => w.setEdge(e.currentTarget.value === 'own' ? { drawing: [] } : { ring: null, drawing: null })}>
          <option value="hull">obal bodů</option>
          <option value="own">vlastní</option>
        </select>
      </label>
      {w.drawing ? (
        <Note icon="info">
          <b>Klikej na body po obvodu.</b> Klikem na první bod obrys uzavřeš.
        </Note>
      ) : (
        !w.ring && (
          <>
            <label class="tw-row">
              <span>Nejdelší hrana</span>
              <Meters value={w.maxEdge} digits={0} testid="survey-edge" label="Nejdelší hrana na okraji" set={(m) => w.setEdge({ maxEdge: Math.min(1000, Math.max(1, m)) })} />
            </label>
            <p class="tw-hint">Delší trojúhelníky na okraji se odříznou, vznikly by jen omylem.</p>
          </>
        )
      )}
      {w.result && !w.result.ask && !w.drawing && !sectionReady(w) && (
        <Note kind="bad" icon="tpl-warn">
          <b>Z bodů terén nevznikne.</b> Prodluž nejdelší hranu, nebo změň obrys.
        </Note>
      )}
    </>
  );
} // prettier-ignore

function Right({ w }: { w: SurveyWork }) {
  const smooth = w.blend > 0;
  return (
    <div class="tw-right keep">
      <h5>Napojení na okolí</h5>
      <p class="tw-hint">Uvnitř platí jen body geodeta. Venku ČÚZK.</p>
      <div class="tw-seg" role="radiogroup" aria-label="Napojení na okolí">
        {([[true, 'plynule'], [false, 'bez úprav']] as const).map(([on, t]) => (
          <button type="button" role="radio" key={t} aria-checked={smooth === on} data-testid={`survey-blend-${on ? 'on' : 'off'}`} onClick={() => w.setEdge({ blend: on ? 10 : 0 })}>
            {t}
          </button>
        ))}
      </div>
      {smooth ? (
        <>
          <label class="tw-row">
            <span>Přechod na</span>
            <Meters value={w.blend} digits={0} testid="survey-blend" label="Šířka přechodu" set={(m) => w.setEdge({ blend: Math.min(100, Math.max(0, m)) })} />
          </label>
          <Note kind="ok" icon="tpl-ok">
            Výšky ČÚZK se v pásu u hranice přitáhnou k zaměření. Body geodeta se nemění nikdy.
          </Note>
        </>
      ) : (
        <Note kind="bad" icon="tpl-warn">
          Na hranici zaměření vznikne schod. Řez i vrstevnice by v tom místě lhaly.
        </Note>
      )}
      <hr />
      <Edge w={w} />
      <AroundBox w={w} />
      {w.waiting.length > 0 && (
        <Note kind="warn" icon="tpl-warn">
          <b data-testid="survey-waiting">{bodu(w.waiting.length)} čeká na rozhodnutí</b> a do terénu nevstoupí. Vyřešíš je tady o krok zpět, nebo později v info boxu.
        </Note>
      )}
    </div>
  );
} // prettier-ignore

export function PlaceSurvey({ w }: { w: SurveyWork }) {
  return (
    <>
      <Left w={w} />
      <div class="tw-mid">
        <div class="tw-top map3">
          {w.result?.ask ? (
            <div class="tw-map">
              <p class="tw-map-empty">Na tomhle místě mapa není.</p>
            </div>
          ) : (
            <SurveyMap w={w} />
          )}
        </div>
        <Section w={w} />
      </div>
      <Right w={w} />
    </>
  );
}
