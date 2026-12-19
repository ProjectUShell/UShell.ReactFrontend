/**
 * The directory the shell is served from (`<base href>`), without host, always ending with '/'.
 * Kept in its own module: it is needed by the bootstrap, the login and the workspace handling,
 * and must not drag the App component into those imports (that was a circular import).
 */
export function pickBasePath(): string {
  const baseElement = document.getElementsByTagName("base")[0];
  if (!baseElement) return "/";
  // the browser resolves <base href> to an absolute url - keep only the path
  const path = new URL(baseElement.href, window.location.href).pathname;
  return path.endsWith("/") ? path : path + "/";
}

/**
 * Where portfolios are loaded from: `<meta name="portfolioLocation">` (set by the host, e.g. the
 * UniversalBFF or the dev server) or '<base path>portfolio'.
 */
export function pickPortfolioLocation(): string {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="portfolioLocation"]',
  );
  return meta?.content ? meta.content : pickBasePath() + "portfolio";
}

/** Absolute url the OAuth provider redirects back to (the shell itself). */
export function getRedirectUri(): string {
  const basePath = pickBasePath();
  return basePath === "/"
    ? window.location.origin
    : window.location.origin + basePath;
}
