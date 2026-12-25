// Tvar dílu „měkký prošívaný povrch“ (STAV-calouneni 4): sedák, opěrák, čelo postele, stěnový panel. Jeden díl dá
// podle voleb pěnu, podklad, potah, knoflíky a lem jako samostatná tělesa.
import type { CustomTemplateDef, Formula, PartAxis, PartDef } from './custom-types.ts';

/** Vzor prošití; u svislých kanálů jdou švy podél druhé příčné osy, u vodorovných podél první. */
export const CUSHION_PATTERNS = ['plain', 'vertical', 'horizontal', 'squares', 'diamonds'] as const;
export type CushionPattern = (typeof CUSHION_PATTERNS)[number];

export const CUSHION_PATTERN_NAMES: Readonly<Record<CushionPattern, string>> = {
  plain: 'hladké',
  vertical: 'svislé kanály',
  horizontal: 'vodorovné kanály',
  squares: 'prošité čtverce',
  diamonds: 'kosočtverce',
};

/** Popis tvaru pro AI (itemTemplate.language). */
export const CUSHION_HELP =
  '{ kind: "cushion", axis, pattern, pitch, depth, radius, corner, base, cover, buttons, piping } – měkký prošívaný povrch ' +
  '(sedák, opěrák, čelo postele, stěnový panel) v kvádru dílu dx × dy × dz: rovná spodní plocha je na začátku osy ' +
  'axis, měkký líc na jejím konci (sedák axis z, opěrák y). pattern plain = hladký, vertical = kanály se švy podél ' +
  'druhé příčné osy, horizontal = podél první, squares = prošité čtverce, diamonds = kosočtverce; pitch = rozteč ' +
  'prošití (vzorec, nebo [podél první, podél druhé osy]), upraví se na celý počet dílků, takže na kraji nezbude ' +
  'proužek; depth = hloubka prošití, radius = zaoblení hran i rohů (nejvýš polovina rozteče a tloušťka pěny), corner = větší zaoblení rohů při ' +
  'pohledu na líc (nejvýš polovina kratší strany; 0 nebo chybí = jen radius). Role ' +
  'dílu = pěna; base { role, t } = podkladní deska pod pěnou, cover { role, t } = potah přes líc i boky (běžně t 2), ' +
  'buttons { role, d } = knoflíky v křížení švů (jen squares a diamonds), piping { role, d } = lem po obvodu líce; ' +
  'míra 0 vrstvu vypne. Rozměry dílu jsou celá obálka i s podkladem a lemem. Bez vrstev je to jedno měkké těleso; ' +
  'moc hustý vzor na velké ploše je chyba s radou (zvětši rozteč, nebo plochu rozděl na víc dílů)';

/** Vrstva s vlastním materiálem a tloušťkou (podklad, potah). */
export interface CushionLayer {
  readonly role: string;
  readonly t: Formula;
}

/** Kulatý doplněk s průměrem (knoflíky, šňůra lemu). */
export interface CushionTrim {
  readonly role: string;
  readonly d: Formula;
}

/**
 * Měkký povrch v kvádru dílu: rovná spodní plocha je v nule osy `axis`, líc na druhém konci. Role dílu je pěna; bez
 * podkladu a potahu je to jedno měkké těleso.
 */
export interface CushionShape {
  readonly kind: 'cushion';
  readonly axis: PartAxis;
  readonly pattern: CushionPattern;
  /** Rozteč prošití (jedna, nebo podél první a druhé příčné osy); upraví se, aby vyšla na celé kanály. */
  readonly pitch?: Formula | readonly [Formula, Formula];
  /** Hloubka prošití pod líc. */
  readonly depth?: Formula;
  /** Zaoblení hran a rohů. */
  readonly radius: Formula;
  /** Zaoblení rohů při pohledu na líc; chybí nebo menší než `radius` = jen zaoblení hran. */
  readonly corner?: Formula;
  /** Podkladní deska pod pěnou (0 = bez ní). */
  readonly base?: CushionLayer;
  /** Potah přes pěnu i hrany podkladu. */
  readonly cover?: CushionLayer;
  /** Knoflíky v místech, kde se švy kříží (čtverce, kosočtverce). */
  readonly buttons?: CushionTrim;
  /** Lem (kedr) po obvodu líce. */
  readonly piping?: CushionTrim;
}

/** Údaje pro výpis čalouníka, spočítané se tvarem. */
export interface CushionInfo {
  readonly pattern: CushionPattern;
  /** Osa kusu, na jejímž konci je líc. */
  readonly axis: 'x' | 'y' | 'z';
  /** Celý kus s podkladem (podél příčných os a ven od plochy). */
  readonly size: readonly [number, number, number];
  /** Tloušťka podkladu a pěny (s potahem); podklad 0 = bez něj. */
  readonly base: number;
  readonly foam: number;
  /** Čistá plocha potahu v mm²: líc a boky, bez přídavku na prošití a záložky. */
  readonly area: number;
  /** Počet dílků prošití podél příčných os a skutečná rozteč. */
  readonly cells: readonly [number, number];
  readonly pitch: readonly [number, number];
  readonly buttons: number;
  /** Průměr a délka lemu (0 = bez lemu). */
  readonly piping: number;
  readonly pipingLength: number;
  /** Zaoblení rohů (jen když je větší než zaoblení hran). */
  readonly corner?: number;
}

/** Výchozí materiál role v měkkém povrchu (klíč knihovny materiálů); jiná role ho nemá. */
export function cushionMaterial(d: Pick<CustomTemplateDef, 'parts'>, role: string): { material?: string } {
  const found = d.parts.flatMap(({ shape: s, role: own }) => {
    if (s.kind !== 'cushion') return [];
    const fabric = [s.cover, s.buttons, s.piping].some((x) => x?.role === role);
    return own === role ? ['foam-pu'] : s.base?.role === role ? ['plywood'] : fabric ? ['fabric'] : [];
  });
  return found[0] ? { material: found[0] } : {};
}

/** Role dílu i jeho vrstev (podklad, potah, knoflíky, lem). */
export function rolesOfPart(p: PartDef): readonly string[] {
  if (p.shape.kind !== 'cushion') return [p.role];
  const { base, cover, buttons, piping } = p.shape;
  return [p.role, ...[base, cover, buttons, piping].flatMap((x) => (x ? [x.role] : []))];
}
