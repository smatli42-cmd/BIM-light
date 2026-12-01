// Galerie ikon (pravidla stylu ikon, koncepce rozhraní 6): všechny ikony sady v mřížce s názvem, zdrojem
// a místem použití, ve velikostech Malé / Střední / Velké, světle i tmavě; nahoře návrhy variant BIM
// ikon k výběru klikem a vlastní SVG (IconChoice.tsx, docs/navrh-ikon.md). Adresa …/BIM-light/#ikony, odkaz v Nastavení (vývoj).
import { useEffect, useState } from 'preact/hooks';
import { IconShapes } from '../ui/icons/Icon.tsx';
import { GROUP_LABEL, ICON_CATALOG, iconSource, type IconGroup } from '../ui/icons/catalog.ts';
import { ICONS, type IconName } from '../ui/icons/paths.ts';
import { DraftSection } from './DraftSection.tsx';
import { IconChoiceSection } from './IconChoice.tsx';
import { loadIconChoice, saveIconChoice, type IconChoice } from './icon-choice.ts';

/** Velikosti ikon v rozhraní: seznamy, lišty, paleta (koncepce rozhraní 6). */
const SIZES = [
  [16, 'Malé'],
  [20, 'Střední'],
  [24, 'Velké'],
] as const;

function Sizes({ shapes }: { shapes: readonly string[] }) {
  return (
    <div class="ig-sizes">
      {SIZES.map(([px, label]) => (
        <span key={px} class="ig-size" title={`${label} – ${px} px`}>
          <IconShapes shapes={shapes} size={px} />
        </span>
      ))}
    </div>
  );
}

function IconCard({ name }: { name: IconName }) {
  const [, where] = ICON_CATALOG[name];
  const source = iconSource(name);
  return (
    <figure class="ig-card" data-testid="icon-card" data-icon={name}>
      <Sizes shapes={ICONS[name]} />
      <figcaption>
        <strong>{name}</strong>
        <span class={source === 'vlastní' ? 'ig-src own' : 'ig-src'}>{source}</span>
        <span class="muted">{where}</span>
      </figcaption>
    </figure>
  );
}

const GROUPS = Object.keys(GROUP_LABEL) as IconGroup[];

export function IconGallery() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  const names = Object.keys(ICONS) as IconName[];
  const [choice, setChoice] = useState(loadIconChoice);
  const set = (c: IconChoice) => (setChoice(c), saveIconChoice(c));
  return (
    <div class="icon-gallery">
      <header class="topbar">
        <h1>Galerie ikon</h1>
        <button class={dark ? '' : 'active'} onClick={() => setDark(false)}>
          Světlý
        </button>
        <button class={dark ? 'active' : ''} onClick={() => setDark(true)}>
          Tmavý
        </button>
        <span class="muted">
          {names.length} ikon · velikosti {SIZES.map(([px, l]) => `${l} ${px}`).join(' / ')} px · pravidla:
          koncepce rozhraní, část 6
        </span>
        <a href="./">← zpět do programu</a>
      </header>
      <DraftSection choice={choice} set={set} />
      <IconChoiceSection choice={choice} set={set} />
      <h2 class="ig-all-head">Všechny ikony programu (jen k prohlédnutí)</h2>
      {GROUPS.map((g) => (
        <section key={g} class="ig-section" data-testid={`icon-group-${g}`}>
          <h2>{GROUP_LABEL[g]}</h2>
          <div class="ig-grid">
            {names
              .filter((n) => ICON_CATALOG[n][0] === g)
              .map((n) => (
                <IconCard key={n} name={n} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
