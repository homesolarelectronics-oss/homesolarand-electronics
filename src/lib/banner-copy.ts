/**
 * Banner copy supports a `{year}` token (e.g. "{year} Collection") that is
 * resolved at render time so dated promotional labels stay current without
 * editing the content every January.
 */
export function resolveBannerYear(text: string, year: number = new Date().getFullYear()): string {
  return text.replace(/\{year\}/gi, String(year));
}

type BannerCopy = {
  eyebrow: string;
  title: string;
  titleLight: string;
  cta: { label: string; href: string };
};

/**
 * Resolves the `{year}` token across every copy field of a homepage banner.
 * Call this inside a cached/server scope so the resolved year stays stable
 * across the prerender.
 */
export function resolveBannerCopy<T extends BannerCopy>(
  banner: T,
  year: number = new Date().getFullYear(),
): T {
  return {
    ...banner,
    eyebrow: resolveBannerYear(banner.eyebrow, year),
    title: resolveBannerYear(banner.title, year),
    titleLight: resolveBannerYear(banner.titleLight, year),
    cta: { ...banner.cta, label: resolveBannerYear(banner.cta.label, year) },
  };
}
