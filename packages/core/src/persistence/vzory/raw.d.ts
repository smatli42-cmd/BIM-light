// Vzorové soubory starých verzí se v testech načítají jako text (Vite `?raw`), byte po bytu jak je uložil
// tehdejší program (revize 03-1, 03-3).
declare module '*.json?raw' {
  const text: string;
  export default text;
}
