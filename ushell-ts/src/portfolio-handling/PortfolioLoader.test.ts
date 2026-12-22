import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("PortfolioLoader.loadModuleDescription", () => {
  const files: Record<string, any> = {
    "http://host/portfolio/demo.json": {
      moduleDescriptionUrls: [
        "depot/module.json",
        "http://cdn/todo/module.json",
      ],
    },
    "http://host/portfolio/empty.json": { moduleDescriptionUrls: [] },
    "http://host/depot/module.json": {
      usecases: [{ usecaseKey: "depot.uc" }],
      commands: [{ uniqueCommandKey: "depot.cmd" }],
      services: [
        { serviceName: "DepotService", providerArguments: { url: "api" } },
      ],
      datasources: [{ datasourceUid: "ds1", entityName: "Person" }],
    },
    "http://cdn/todo/module.json": {
      usecases: [{ usecaseKey: "todo.uc" }],
      commands: [{ uniqueCommandKey: "todo.cmd" }],
    },
  };

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        files[url]
          ? new Response(JSON.stringify(files[url]), { status: 200 })
          : new Response("not found", { status: 404, statusText: "Not Found" }),
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("accepts the file name of the portfolio index ('demo.json' = 'demo')", async () => {
    const { portfolio } = await PortfolioLoader.loadModuleDescription(
      "http://host/portfolio",
      "empty.json",
    );
    expect(portfolio.moduleDescriptionUrls).toEqual([]);
    expect(PortfolioLoader.GetPortfolioUrl()).toBe("empty");
  });

  it("merges all modules in the declared order; usecases and services know their module folder", async () => {
    const { module } = await PortfolioLoader.loadModuleDescription(
      "http://host/portfolio",
      "demo",
    );
    expect(module.usecases.map((u) => u.usecaseKey)).toEqual([
      "depot.uc",
      "todo.uc",
    ]);
    expect(module.commands.map((c) => c.uniqueCommandKey)).toEqual([
      "depot.cmd",
      "todo.cmd",
    ]);
    expect((module.usecases[1] as any).moduleFinalPathWithoutFilename).toBe(
      "http://cdn/todo",
    );
    expect(module.services).toHaveLength(1);
    expect((module.services[0] as any).moduleFinalPathWithoutFilename).toBe(
      "http://host/depot",
    );
    expect(module.datasources.map((d) => d.datasourceUid)).toEqual(["ds1"]);
  });

  it("accepts a portfolio without modules", async () => {
    const { module } = await PortfolioLoader.loadModuleDescription(
      "http://host/portfolio",
      "empty",
    );
    expect(module.usecases).toEqual([]);
  });

  it("reports HTTP errors instead of failing on the JSON of an error page", async () => {
    await expect(
      PortfolioLoader.loadModuleDescription("http://host/portfolio", "missing"),
    ).rejects.toThrow("404");
  });
});
