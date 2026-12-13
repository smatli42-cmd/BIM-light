// Pracovní desky v projektu (E4e): prázdný seznam v novém projektu a v souboru verze 97 (vývojová fáze – bez
// převodu dat, jen doplnění prázdného seznamu, aby starší soubor šel otevřít).
type Obj = Record<string, unknown>;

export const withWorktops = <T extends Obj>(data: T): T => ({ ...data, worktops: data['worktops'] ?? {} });
