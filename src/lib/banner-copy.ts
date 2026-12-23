/**
 * Banner copy supports a `{year}` token (e.g. "{year} Collection") that is
 * resolved at render time so dated promotional labels stay current without
 * editing the content every January.
 */
export function resolveBannerYear(text: string, year: number = new Date().getFullYear()): string {
  return text.replace(/\{year\}/gi, String(year));
}
