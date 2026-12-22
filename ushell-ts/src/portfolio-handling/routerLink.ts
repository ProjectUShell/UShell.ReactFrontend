/**
 * Where a 'navigate' command leads. 'routerLink' is a text: a path of the shell ('/depot.Customers',
 * 'depot.Customers/123', with '?...' if needed) or an address of another site ('https://...').
 * Older descriptions have a list of path parts (['/', 'depot.Customers']) as in Angular.
 */
export type RouterTarget =
  { kind: "path"; path: string } | { kind: "external"; url: string };

export function routerTargetOf(routerLink: unknown): RouterTarget | null {
  let text: string | null = null;
  if (typeof routerLink == "string") {
    text = routerLink.trim();
  } else if (Array.isArray(routerLink)) {
    const parts: string[] = routerLink
      .filter((p) => typeof p == "string" || typeof p == "number")
      .map((p) =>
        String(p)
          .trim()
          .replace(/^\/+|\/+$/g, ""),
      )
      .filter((p) => p != "");
    text = "/" + parts.join("/");
  }
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) return { kind: "external", url: text };
  // no other schemes (javascript:, data:, ...) and no addresses of other hosts ('//host')
  if (/^[a-z][a-z0-9+.-]*:/i.test(text) || text.startsWith("//")) return null;
  return { kind: "path", path: text.startsWith("/") ? text : "/" + text };
}
