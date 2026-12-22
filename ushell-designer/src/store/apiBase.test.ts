import { describe, expect, it } from "vitest";
import { apiBase, apiUrl } from "./apiBase";

const page = (url: string) => ({ baseURI: url }) as Document;

describe("apiBase", () => {
  it("is next to the page of the designer", () => {
    expect(apiBase(page("http://localhost:3020/"))).toBe("/");
    expect(apiUrl("api/files", page("http://localhost:3020/"))).toBe(
      "/api/files",
    );
    expect(apiUrl("api/files", page("http://localhost:5300/designer/"))).toBe(
      "/designer/api/files",
    );
    expect(
      apiUrl("/api/pictures/a.png", page("http://localhost:5300/designer/")),
    ).toBe("/designer/api/pictures/a.png");
  });
});
