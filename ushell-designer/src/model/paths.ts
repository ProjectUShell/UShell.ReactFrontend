/** paths of files in the folder of the designer ('/' separated, relative to the folder) */

export const folderOf = (path: string): string =>
  path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";

/** true for urls the folder cannot contain (absolute, server root) */
export const isOutside = (url: string): boolean =>
  /^[a-z][a-z0-9+.-]*:/i.test(url) ||
  url.startsWith("/") ||
  url.startsWith("\\");

/**
 * The file a url in a file refers to, as path in the folder, or null when it points outside.
 * Relative to the file (like the shell resolves portfolio urls).
 */
export function resolveIn(
  fromFile: string,
  url: string | null | undefined,
): string | null {
  if (!url || !url.trim() || isOutside(url.trim())) return null;
  const parts: string[] = [];
  for (const part of (
    folderOf(fromFile) + url.trim().replace(/\\/g, "/")
  ).split("/")) {
    if (part == "" || part == ".") continue;
    if (part == "..") {
      if (parts.length == 0) return null;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}

/** the url that refers from one file to another */
export function relativeUrl(fromFile: string, toFile: string): string {
  const from: string[] = folderOf(fromFile).split("/").filter(Boolean);
  const to: string[] = toFile.split("/");
  let same = 0;
  while (same < from.length && same < to.length - 1 && from[same] == to[same])
    same++;
  return [...from.slice(same).map(() => ".."), ...to.slice(same)].join("/");
}
