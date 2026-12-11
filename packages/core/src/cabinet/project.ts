// Skříně a knihovna skříní v projektu (nábytek N1): prázdné seznamy v novém projektu a v projektu verze 87 (vývojová fáze –
// bez převodu dat, jen doplnění prázdného seznamu, aby starší soubor šel otevřít).
type Obj = Record<string, unknown>;

export const withCabinets = <T extends Obj>(data: T): T => ({
  ...data,
  cabinets: data['cabinets'] ?? {},
  cabinetTypes: data['cabinetTypes'] ?? {},
});
