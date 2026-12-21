import { describe, expect, it } from "vitest";
import { relativeUrl, resolveIn } from "../model/paths";
import { buildDraft, pictureUrl, portfolioFor } from "./draft";
import { MemoryDesignerStore } from "../store/MemoryDesignerStore";
import { FolderIndex } from "../model/folderIndex";
import { withValue } from "../model/jsonDocument";

describe("paths", () => {
  it("resolves urls relative to a file and stays in the folder", () => {
    expect(resolveIn("p/a.portfolio.json", "b.ci.json")).toBe("p/b.ci.json");
    expect(resolveIn("p/a.portfolio.json", "../m/module.json")).toBe(
      "m/module.json",
    );
    expect(resolveIn("a.json", "../x.json")).toBeNull();
    expect(resolveIn("a.json", "http://host/x.json")).toBeNull();
    expect(resolveIn("a.json", "/x.json")).toBeNull();
    expect(resolveIn("a.json", "")).toBeNull();
  });
  it("builds relative urls", () => {
    expect(relativeUrl("p/a.json", "p/b.json")).toBe("b.json");
    expect(relativeUrl("p/a.json", "m/b.json")).toBe("../m/b.json");
    expect(relativeUrl("a.json", "m/b.json")).toBe("m/b.json");
  });
  it("shows pictures of the folder through the designer server", () => {
    expect(pictureUrl("ci/a.ci.json", "img/logo.svg")).toBe(
      "/api/pictures/ci/img/logo.svg",
    );
    expect(pictureUrl("a.ci.json", "https://cdn/logo.png")).toBe(
      "https://cdn/logo.png",
    );
    expect(pictureUrl("a.ci.json", "x.json")).toBeNull();
  });
  it("keeps the order of properties and removes unset ones", () => {
    expect(Object.keys(withValue({ a: 1, b: 2, c: 3 }, "b", 5))).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(withValue({ a: 1, b: 2 }, "a", undefined)).toEqual({ b: 2 });
  });
});

const files = {
  "default.portfolio.json": JSON.stringify({
    applicationTitle: "Demo",
    logoUrlLight: "logo.png",
    ciDescriptionUrl: "default.ci.json",
    moduleDescriptionUrls: ["depot", "mine/module.json"],
  }),
  "default.ci.json": JSON.stringify({ look: "vivid", logoUrlDark: "dark.svg" }),
  "mine/module.json": JSON.stringify({ usecases: [{ usecaseKey: "mine.uc" }] }),
  "lonely.ci.json": JSON.stringify({ look: "soft" }),
};
const index = (store: MemoryDesignerStore): FolderIndex => ({
  files: Object.keys(files).map((path) => ({
    path,
    kind: path.endsWith(".portfolio.json")
      ? "portfolio"
      : path.endsWith(".ci.json")
        ? "ci"
        : "module",
    size: 1,
    modified: "",
  })),
  modules: {},
});

describe("draft of the preview", () => {
  it("contains the folder's module and CI descriptions, the unsaved text and absolute pictures", async () => {
    const store = new MemoryDesignerStore(files);
    const built = await buildDraft(
      {
        path: "default.ci.json",
        kind: "ci",
        text: '{ "look": "elegant", "logoUrlDark": "dark.svg" }',
      },
      index(store),
      store,
      "http://localhost:3020",
    );
    expect(built!.portfolioPath).toBe("default.portfolio.json");
    expect(built!.standIn).toBe(false);
    expect(built!.draft.ci).toEqual({
      look: "elegant",
      logoUrlDark: "http://localhost:3020/api/pictures/dark.svg",
    });
    expect(built!.draft.portfolio.logoUrlLight).toBe(
      "http://localhost:3020/api/pictures/logo.png",
    );
    // 'depot' is not in the folder: the shell loads it
    expect(Object.keys(built!.draft.modules!)).toEqual(["mine/module.json"]);
  });

  it("shows a file no portfolio uses in a portfolio of its own", async () => {
    const store = new MemoryDesignerStore(files);
    const found = await portfolioFor(
      { path: "lonely.ci.json", kind: "ci", text: "{}" },
      index(store),
      async (p) => (await store.read(p)).content,
    );
    expect(found).toMatchObject({
      standIn: true,
      portfolio: { ciDescriptionUrl: "lonely.ci.json" },
    });
  });

  it("has no CI without a CI url and nothing for invalid text", async () => {
    const store = new MemoryDesignerStore(files);
    const built = await buildDraft(
      {
        path: "default.portfolio.json",
        kind: "portfolio",
        text: '{ "moduleDescriptionUrls": [] }',
      },
      index(store),
      store,
      "",
    );
    expect(built!.draft.ci).toBeNull();
    expect(
      await buildDraft(
        { path: "default.portfolio.json", kind: "portfolio", text: "{" },
        index(store),
        store,
        "",
      ),
    ).toBeNull();
  });
});
