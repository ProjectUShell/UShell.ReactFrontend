import { describe, expect, it } from "vitest";
import { userNameOf } from "./PortfolioBasedMenuService";

describe("user name from token claims", () => {
  it("prefers names, shows the login below and falls back to the id", () => {
    expect(userNameOf({ name: "Anna Berg", email: "anna@x.de", sub: "42" })).toEqual({
      name: "Anna Berg",
      detail: "anna@x.de",
    });
    expect(userNameOf({ given_name: "Anna", family_name: "Berg", sub: "7" })).toEqual({
      name: "Anna Berg",
      detail: "7",
    });
    expect(userNameOf({ preferred_username: "aberg", sub: "42" })).toEqual({
      name: "aberg",
      detail: "42",
    });
    expect(userNameOf({ sub: "2100649549919072334" })).toEqual({
      name: undefined,
      detail: "2100649549919072334",
    });
    expect(userNameOf(null)).toEqual({ name: undefined, detail: undefined });
  });
});
