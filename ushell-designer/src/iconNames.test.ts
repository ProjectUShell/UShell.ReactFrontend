/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";
import { describe, expect, it } from "vitest";
import { hasIcon } from "ushell-common-components";

/* An unknown icon name renders nothing (an empty button): every name in the code has to be known. */

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path: string = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

const namesIn = (text: string): string[] =>
  [
    ...[...text.matchAll(/<Icon\s+name=\{([^}]*)\}/g)].map((m) => m[1]),
    ...[...text.matchAll(/<Icon\s+name=(["'][^"']+["'])/g)].map((m) => m[1]),
  ].flatMap((e) =>
    [...e.matchAll(/["']([a-z][a-z0-9-]*)["']/g)].map((m) => m[1]),
  );

describe("icon names in the designer", () => {
  it("are all known to the icon set", () => {
    const unknown: string[] = [];
    sources(__dirname).forEach((path) =>
      namesIn(
        readFileSync(path, "utf-8").replace(/[=!]==?\s*["'][^"']*["']/g, ""),
      )
        .filter((n) => !hasIcon(n))
        .forEach((n) => unknown.push(`${relative(__dirname, path)}: ${n}`)),
    );
    expect(unknown).toEqual([]);
  });
});
