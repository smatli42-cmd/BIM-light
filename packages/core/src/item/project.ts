// Předměty a typy předmětů v projektu (volný nábytek P1): prázdné seznamy v novém projektu i ve starším
// souboru (vývojová fáze – bez převodu dat, jen doplnění prázdného seznamu).
type Obj = Record<string, unknown>;

export const withItems = <T extends Obj>(data: T): T => ({
  ...data,
  items: data['items'] ?? {},
  itemTypes: data['itemTypes'] ?? {},
});
