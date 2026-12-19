import { describe, expect, it } from "vitest";
import { PortfolioLoader } from "./PortfolioLoader";

describe("PortfolioLoader module urls", () => {
  it("detects absolute urls", () => {
    expect(
      PortfolioLoader.isPathAbsolute("http://host/depot/module.json"),
    ).toBe(true);
    expect(PortfolioLoader.isPathAbsolute("//host/depot/module.json")).toBe(
      true,
    );
    expect(PortfolioLoader.isPathAbsolute("depot/module.json")).toBe(false);
    expect(PortfolioLoader.isPathAbsolute("/depot/module.json")).toBe(false);
  });

  it("resolves module urls relative to the portfolio location (without a trailing /portfolio)", () => {
    expect(
      PortfolioLoader.getFullModuleUrl(
        "http://host/portfolio",
        "depot/module.json",
      ),
    ).toBe("http://host/depot/module.json");
    expect(PortfolioLoader.getFullModuleUrl("/", "depot/module.json")).toBe(
      "/depot/module.json",
    );
  });
});
