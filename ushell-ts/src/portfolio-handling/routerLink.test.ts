import { describe, expect, it } from "vitest";
import { routerTargetOf } from "./routerLink";

describe("routerTargetOf", () => {
  it("leads to paths of the shell", () => {
    expect(routerTargetOf("/depot.Customers")).toEqual({
      kind: "path",
      path: "/depot.Customers",
    });
    expect(routerTargetOf(" depot.Customers/12?x=1 ")).toEqual({
      kind: "path",
      path: "/depot.Customers/12?x=1",
    });
    expect(routerTargetOf(["/", "depot.Customers", 12])).toEqual({
      kind: "path",
      path: "/depot.Customers/12",
    });
  });

  it("opens other sites, refuses other schemes and hosts", () => {
    expect(routerTargetOf("https://example.com/a")).toEqual({
      kind: "external",
      url: "https://example.com/a",
    });
    expect(routerTargetOf("javascript:alert(1)")).toBeNull();
    expect(routerTargetOf("//evil.example")).toBeNull();
    expect(routerTargetOf("")).toBeNull();
    expect(routerTargetOf(null)).toBeNull();
    expect(routerTargetOf({ path: "/x" })).toBeNull();
  });
});
