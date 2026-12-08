// Obrázky voleb v Editoru typů (požadavek uživatele 2026-12-09, Archicad – náhled u voleb panelu): sekce typu
// ukazuje obrázek volby, nad kterou je myš nebo která má zaměření (klávesnice); bez toho první volbu sekce.
// Obrázek kreslí jádro ze vzoru (type-picture/), zvýraznění barvou motivu (currentColor). Pole volby nese
// `data-pic` s klíčem; zdroj obrázků dá Editor typů kontextem – v info boxu kontext není a obrázky se nekreslí.
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useState } from 'preact/hooks';
import type { TypePicture } from '@bim-light/core';

/** Obrázek volby podle klíče (data-pic); text = chyba kresby. */
export type PictureSource = (key: string) => TypePicture | string;

export const PictureContext = createContext<PictureSource | null>(null);

/** Klíč volby pole dílu skladby schodiště. */
export const partPic = (partId: string, field: string) => `part:${partId}:${field}`;

function keyAt(e: Event): string | null {
  const el = e.target instanceof Element ? e.target.closest('[data-pic]') : null;
  return el?.getAttribute('data-pic') ?? null;
}

/** Obrázek a věta pod ním; při chybě kresby jen věta o chybě (Editor dál funguje). */
function Figure({ k, pic }: { k: string; pic: TypePicture | string }) {
  const ok = typeof pic !== 'string';
  return (
    <figure class="tp-figure" data-testid="type-picture" data-pic-key={k} title={ok ? pic.hint : pic}>
      {ok ? (
        // SVG je kresba jádra (drawingToSvg) – text z modelu je v něm escapovaný.
        <div class="tp-svg" dangerouslySetInnerHTML={{ __html: pic.svg }} />
      ) : (
        <div class="muted">Obrázek se nepodařilo nakreslit: {pic}</div>
      )}
      {ok && <figcaption>{pic.hint}</figcaption>}
    </figure>
  );
}

/** Obsah sekce s obrázkem volby (první = výchozí klíč, dokud uživatel nenajede na jinou volbu). */
export function WithPicture(props: { first: string; children: ComponentChildren }) {
  const source = useContext(PictureContext);
  const [key, setKey] = useState(props.first);
  if (!source) return <>{props.children}</>;
  const pick = (e: Event) => {
    const k = keyAt(e);
    if (k && k !== key) setKey(k);
  };
  // Volba zmizela (smazaný díl skladby) → zpět na první volbu sekce.
  const own = source(key);
  const shown = typeof own === 'string' && key !== props.first ? props.first : key;
  return (
    <div class="tp-host" onMouseOver={pick} onFocusIn={pick}>
      <Figure k={shown} pic={shown === key ? own : source(shown)} />
      {props.children}
    </div>
  );
}
