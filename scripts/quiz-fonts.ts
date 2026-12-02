export const fontOptions = new Map([
  ['Shippori Mincho', 'serif'],
  ['Noto Serif JP', 'serif'],
  ['Klee One', 'cursive'],
  ['Noto Sans JP', 'sans-serif'],
  ['Zen Maru Gothic', 'sans-serif'],
  ['Dela Gothic One', 'sans-serif'],
  ['Kaisei Decol', 'serif'],
  ['Potta One', 'cursive'],
  ['DotGothic16', 'sans-serif'],
  ['Hachi Maru Pop', 'cursive'],
  ['Rampart One', 'cursive'],
  ['Reggae One', 'cursive'],
  ['WDXL Lubrifont SC', 'sans-serif'],
  ['Yuji Boku', 'serif']
]);

export function fontFamily(name: string | null) {
  const fallback = name === null ? undefined : fontOptions.get(name);
  return fallback ? `'${name}', ${fallback}` : 'serif';
}
