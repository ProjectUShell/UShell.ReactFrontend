import { describe, expect, it } from "vitest";
import { checkJson, detectJsonFormat, formatJson } from "./jsonFormat";
import { checkNewName, starterText } from "./fileKinds";

describe("json format", () => {
  it("keeps indentation, line ends and the final line break of the file", () => {
    const text = '{\r\n    "a": [\r\n        1\r\n    ]\r\n}';
    const format = detectJsonFormat(text);
    expect(format).toEqual({
      indent: "    ",
      eol: "\r\n",
      finalNewline: false,
    });
    expect(formatJson({ a: [1] }, format)).toBe(text);
    expect(formatJson({ a: 1 }, detectJsonFormat('{\n\t"a": 1\n}\n'))).toBe(
      '{\n\t"a": 1\n}\n',
    );
    expect(formatJson({ a: 1 })).toBe('{\n  "a": 1\n}\n');
  });

  it("names line and column of an error", () => {
    const check = checkJson('{\n  "a": 1,\n  "b" 2\n}');
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.line).toBe(3);
      expect(check.column).toBeGreaterThan(3);
      expect(check.message).not.toMatch(/position/);
    }
    const early = checkJson('{\n  "a": [1,');
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.line).toBe(2);
    expect(checkJson("\uFEFF{}")).toEqual({ ok: true, value: {} });
    const after = checkJson("{}\n,");
    expect(after.ok).toBe(false);
    if (!after.ok) {
      expect(after.message).not.toMatch(/position|line/);
      expect(after.line).toBe(2);
    }
  });
});

describe("new files", () => {
  it("makes file names from names", () => {
    expect(checkNewName("portfolio", "Sales App", [])).toEqual({
      path: "Sales-App.portfolio.json",
    });
    expect(checkNewName("module", "crm/Customers", [])).toEqual({
      path: "crm/Customers.module.json",
    });
    expect(checkNewName("ci", "x.ci.json", [])).toEqual({ path: "x.ci.json" });
    expect(checkNewName("json", "", [])).toEqual({ error: "Enter a name." });
    expect(checkNewName("json", "../x", [])).toHaveProperty("error");
    expect(checkNewName("portfolio", "a", ["A.portfolio.json"])).toEqual({
      error: "'a.portfolio.json' exists already.",
    });
  });

  it("starts files with valid content", () => {
    const module = JSON.parse(starterText("module", "Sales"));
    expect(module.moduleUid).toBe("sales");
    expect(module.workspaces).toEqual([]);
    expect(JSON.parse(starterText("portfolio", "Sales")).applicationTitle).toBe(
      "Sales",
    );
  });
});
