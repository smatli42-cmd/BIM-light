// Komponenta ikony (koncepce rozhraní, část 6): jedna sada SVG pro světlý i tmavý motiv, barva z textu.
// Velikost v rem, takže roste s velikostí rozhraní (1 rem = 10 px × násobek, session/ui-scale.ts).
// Skupina tlačítek ji může zvětšit proměnnou CSS --icon-size (ikona vyplní tlačítko, koncepce rozhraní 6a).
import { ICONS, type IconName } from './paths.ts';

/** Mřížka ikon (pravidla stylu, koncepce rozhraní 6): všechny ikony se kreslí ve 24 × 24. */
export const ICON_GRID = 24;
/** Tah čáry v jednotkách mřížky: 1,5; u malých ikon (16 px a méně) 2, aby čára nezeslábla pod 1 px. */
export function iconStroke(size: number): number {
  return size <= 16 ? 2 : 1.5;
}

/** Jeden tvar ikony: path „d“, kruh „c:cx,cy,r“, obdélník „r:x,y,w,h,rx“. */
function Shape({ d }: { d: string }) {
  if (d.startsWith('c:')) {
    const [cx, cy, r] = d.slice(2).split(',').map(Number);
    return <circle cx={cx} cy={cy} r={r} />;
  }
  if (d.startsWith('r:')) {
    const [x, y, width, height, rx] = d.slice(2).split(',').map(Number);
    return <rect x={x} y={y} width={width} height={height} rx={rx} />;
  }
  return <path d={d} />;
}

/** Ikona ze seznamu tvarů (i návrhy variant v galerii ikon). */
export function IconShapes({ shapes, size = 20 }: { shapes: readonly string[]; size?: number }) {
  return (
    <svg
      class="icon"
      width={size}
      height={size}
      style={{ width: `var(--icon-size, ${size / 10}rem)`, height: `var(--icon-size, ${size / 10}rem)` }}
      viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`}
      fill="none"
      stroke="currentColor"
      stroke-width={iconStroke(size)}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {shapes.map((d, i) => (
        <Shape key={i} d={d} />
      ))}
    </svg>
  );
}

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <IconShapes shapes={ICONS[name]} size={size} />;
}

/** Tlačítko s ikonou a stručnou bublinou „název – zkratka“ (koncepce rozhraní, část 7). */
export function IconButton(props: {
  icon: IconName;
  label: string;
  shortcut?: string | undefined;
  description?: string | undefined;
  testid?: string | undefined;
  pressed?: boolean | undefined;
  disabled?: boolean | undefined;
  onClick: (e: MouseEvent) => void;
}) {
  const head = props.shortcut ? `${props.label} – ${props.shortcut}` : props.label;
  return (
    <button
      class="icon-btn"
      data-testid={props.testid}
      aria-label={props.label}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      title={head}
      aria-description={props.description}
      onClick={props.onClick}
    >
      <Icon name={props.icon} />
    </button>
  );
}
