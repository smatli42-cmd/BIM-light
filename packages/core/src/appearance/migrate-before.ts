// Obal starých kroků migrace (revize 03-3: starý krok dává pořád stejný výsledek): kroky před 89 doplňují
// materiály z dnešních knihoven, které už mají výchozí povrch (`appearanceId`, Rozhodl Code 27) a jeho kopii
// v `display.appearances`; tehdejší výsledek je bez nich. Soubor starší než 89 povrchy mít nemůže, takže se
// odeberou vždy.
type Obj = Record<string, unknown>;

function withoutAppearances(out: Obj): Obj {
  const display = out['display'];
  if (typeof display !== 'object' || display === null || !('appearances' in display)) return out;
  const { appearances: _a, ...rest } = display as Obj;
  return { ...out, display: rest };
}

export function beforeAppearances(step: (d: Obj) => Obj): (d: Obj) => Obj {
  return (d) => {
    const out = withoutAppearances(step(d));
    const materials = out['materials'];
    if (typeof materials !== 'object' || materials === null) return out;
    const strip = ([id, m]: [string, unknown]) => {
      if (typeof m !== 'object' || m === null || !('appearanceId' in m)) return [id, m];
      const { appearanceId: _a, ...rest } = m as Obj;
      return [id, rest];
    };
    return { ...out, materials: Object.fromEntries(Object.entries(materials).map(strip)) };
  };
}
