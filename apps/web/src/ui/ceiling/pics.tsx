// Obrázky panelu podhledu podle schválené makety (docs/navrh-podhledy, UOBR a obrSkl): pohled zdola do rohu a řez
// skladbou se závěsy, CD profily a deskou. Barvy má styles/ceiling.css (tokeny vzhledu).
import type { AtticPath, CeilingGridStart, CeilingLevelKind } from '@bim-light/core';
import type { ComponentChildren } from 'preact';

const Pic = ({ children }: { children: ComponentChildren }) => (
  <svg class="cm-pic cl-pic" viewBox="0 0 100 62" aria-hidden="true">
    {children}
  </svg>
);

/** Rovný podhled: jedna výška. */
export const FlatPic = () => (
  <Pic>
    <path class="t-u tn" d="M8 14L92 14L78 50H22Z" />
  </Pic>
);

/** Celý podhled. */
export const WholePic = () => (
  <Pic>
    <path class="t-c tn" d="M8 10H92L78 54H22Z" />
    <path class="t-u tn" d="M27 20H73L66 43H34Z" />
  </Pic>
);

/** Předloha Pás s LED: pás po obvodu a rozsvícený strop nad ním. */
export const LedBandPic = () => (
  <Pic>
    <path class="t-c tn" d="M8 10H92L78 54H22Z" />
    <path class="t-cs tn" d="M27 20H73L66 43H34Z" />
    <path class="t-u" d="M34 25H66L62 39H38Z" />
  </Pic>
);

/** Popsat slovy: tvar navrhne AI. */
export const WordsPic = () => (
  <Pic>
    <path class="t-u tn" d="M8 10H92L78 54H22Z" />
    <path class="r-latka" d="M14 24q18 -12 36 0t38 0M17 33q16 -10 33 0t33 0M20 42q15 -9 30 0t30 0" />
  </Pic>
);

/** Předloha Ostrůvek s LED v řezu: strop, krček, těleso a světlo nad ním. */
export const LedIslandPic = () => (
  <Pic>
    <path class="r-strop" d="M4 8H96" />
    <path class="r-svit" d="M20 34L8 10H34ZM80 34L92 10H66Z" />
    <path class="t-ct tn" d="M28 10H72V36H28Z" />
    <path class="t-u tn" d="M14 36H86V54H14Z" />
    <path class="r-led" d="M18 33H24V36H18ZM76 33H82V36H76Z" />
  </Pic>
);

/** Druhy úrovní; „outline“ je vlastní obrys kreslený po bodech. */
export function LevelPic({ kind }: { kind: CeilingLevelKind | 'base' | 'outline' }) {
  if (kind === 'base') return <FlatPic />;
  if (kind === 'band') return <WholePic />;
  const whole = <path class={`${kind === 'raise' ? 't-c' : 't-u'} tn`} d="M8 10H92L78 54H22Z" />;
  return (
    <Pic>
      {whole}
      {kind === 'drop' && (
        <>
          <path class="t-c tn" d="M8 10H52L46 35H16Z" />
          <path class="t-ct" d="M16 35H46L52 10V15L47 39H17Z" />
        </>
      )}
      {kind === 'island' && (
        <>
          <path class="t-ct" d="M34 41H66L70 23V28L67 46H33Z" />
          <path class="t-c tn" d="M30 23H70L66 41H34Z" />
        </>
      )}
      {kind === 'raise' && (
        <>
          <path class="t-ct tn" d="M28 19H72L66 43H34Z" />
          <path class="t-u tn" d="M32 25H68L64 43H36Z" />
        </>
      )}
      {kind === 'outline' && (
        <>
          <path class="t-c tn" d="M8 10H60Q66 24 44 28T17 38Z" />
          <circle class="teck" cx="60" cy="10" r="2" />
          <circle class="teck" cx="44" cy="28" r="2" />
          <circle class="teck" cx="17" cy="38" r="2" />
        </>
      )}
    </Pic>
  );
}

const Board = ({ y }: { y: number }) => (
  <>
    <path class="sdk0" d={`M4 ${y}H96`} stroke-width="4" />
    <path class="sdk1" d={`M4 ${y}H96`} stroke-width="2.4" />
  </>
);

const tiles = [
  [4, 19],
  [25, 48],
  [75, 21],
] as const;

function Skin({ id }: { id: string }) {
  if (id === 'po7')
    return (
      <>
        {[6, 24, 42, 60, 78].map((x) => (
          <rect key={x} class="r-lista" x={x} y="34" width="14" height="5" />
        ))}
      </>
    );
  if (id === 'po5')
    return (
      <>
        {tiles.map(([x, w]) => (
          <rect key={x} class="r-lista" x={x} y="33" width={w} height="4" />
        ))}
      </>
    );
  return (
    <>
      <Board y={35} />
      {id === 'po3' && <Board y={39.5} />}
    </>
  );
}

const Holes = () => (
  <>
    {[45, 50, 55].flatMap((y, j) =>
      [0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={`${y}-${i}`} class="teck" cx={24 + i * 10.5 + (j % 2) * 4} cy={y} r="1.1" />
      )),
    )}
  </>
);

/** Znak skladby na ploše podhledu: kapka, oheň, rastr kazet, dírky, lamely. */
function Mark({ id }: { id: string }) {
  if (id === 'po5') return <path class="tn" d="M33 40L38 60M67 40L62 60M9 49H91" />;
  if (id === 'po7') return <path class="tn" d="M22 40L29 60M40 40L43 60M58 40L57 60M76 40L71 60" />;
  if (id === 'po6') return <Holes />;
  if (id === 'po2') return <path class="r-latka" d="M50 44c-4 5-5 7-5 9a5 5 0 0 0 10 0c0-2-1-4-5-9z" />;
  if (id === 'po4')
    return <path class="ohen" d="M50 44c6 5 6 8 6 10a6 6 0 0 1-12 0c0-2 2-3 3-5 1 2 2 2 3-5z" />;
  return null;
}

/** Skladba podle klíče knihovny; vlastní typ má obrázek hladké desky. */
export function TypePic({ id }: { id: string | null }) {
  const key = id ?? 'po1';
  const y = key === 'po3' ? 43 : 40;
  return (
    <Pic>
      <path class="d-zav" d="M24 3V24M74 3V24" />
      <path class="r-strop" d="M4 4H96" />
      {key === 'po5' ? (
        <path class="r-al2" d="M24 24v13M18 37h12M74 24v13M68 37h12" />
      ) : (
        <>
          <rect class="d-cd" x="15" y="24" width="18" height="8" />
          <rect class="d-cd" x="65" y="24" width="18" height="8" />
        </>
      )}
      <Skin id={key} />
      <path class="u-a" d={`M4 ${y}H96L84 60H16Z`} />
      <path class="tn" d={`M4 ${y}L16 60H84L96 ${y}`} />
      <Mark id={key} />
    </Pic>
  );
}

/** Počátek rastru kazet v půdorysu: od středu má kraje stejné, od rohu začíná celou kazetou vlevo nahoře. */
export function GridStartPic({ start }: { start: CeilingGridStart }) {
  const corner = start === 'corner';
  const [d, x, y] = corner
    ? ['M28 6V56M48 6V56M68 6V56M88 6V56M8 26H92M8 46H92', 8, 6]
    : ['M20 6V56M40 6V56M60 6V56M80 6V56M8 21H92M8 41H92', 50, 31];
  return (
    <Pic>
      <path class="t-u tn" d="M8 6H92V56H8Z" />
      <path class="tn" d={d} />
      <path class="r-latka" d={corner ? 'M8 20V6H22' : 'M44 31H56M50 25V37'} />
      <circle class="r-latka" cx={x} cy={y} r="3.4" />
    </Pic>
  );
}

const ATTIC: Readonly<Record<AtticPath, string>> = {
  rafters: 'M10 56V44L50 12L90 44V56',
  collar: 'M10 56V44L38 22H62L90 44V56',
  front: 'M24 56V34L38 22H62L76 34V56',
};

/** Kudy vede podhled pod střechou (stav podkroví). */
export const AtticPic = ({ path }: { path: AtticPath }) => (
  <Pic>
    <path class="tn" d="M4 40L50 3L96 40" />
    <path class="sdk0" d={ATTIC[path]} stroke-width="4" />
    <path class="sdk1" d={ATTIC[path]} stroke-width="2.4" />
  </Pic>
);

/** Záhlaví podhledu v podkroví. */
export const AtticWholePic = () => (
  <Pic>
    <path class="sdk0" d="M10 58V44L38 20H62L90 44V58" stroke-width="6" />
  </Pic>
);
