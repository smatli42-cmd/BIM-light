---
paths:
  - "apps/web/src/canvas/**"
  - "apps/web/src/interaction/**"
  - "apps/web/src/ui/sheet/**"
  - "apps/web/src/ui/section/**"
  - "apps/web/src/ui/cabinet-editor/**"
  - "apps/web/src/ui/room-elevation/**"
  - "apps/web/src/ui/item/**"
  - "apps/web/src/ui/window-editor/**"
  - "tools/kresleni-plochy.*"
---

# Ruční kreslení na každé ploše

- Standard: `docs/standard-rucni-kresleni.md` – každá plocha, kde se kreslí nebo táhne myší, má celou sadu
  (úhly a Shift, body přichycení s popisem, vodítka, tracker délka + úhel bez x / y, dočasné kóty, posun
  o číslo, zarovnat, krok, Esc / Enter / Backspace, levý klik). Nic z toho plocha neprogramuje sama.
- Plocha jen dodá převod souřadnic, zdroj bodů a hran a příkaz; zbytek je služba `apps/web/src/interaction`
  (Controller, Tool, DraftEngine, `s.snap`) a jádro `packages/core/src/snap` (základ 20).
- Hlídač `tools/kresleni-plochy.test.mjs`: nový posluchač pohybu myši mimo `interaction/` musí být
  v `tools/kresleni-plochy.json`. Výjimka (`prevod`) jen se souhlasem uživatele a s etapou RKn v plánu
  standardu; po převodu plochy zápis odeber.
