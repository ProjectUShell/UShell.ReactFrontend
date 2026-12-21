// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { createFileStore, kindOf } = require("./fileStore.js");
const { createApi, prepareFolder } = require("./api.js");

let folder = "";
beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "ushell-designer-"));
});
afterEach(() => fs.rmSync(folder, { recursive: true, force: true }));

const status = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.status;
  }
  return 200;
};

describe("file store", () => {
  it("lists the json files with their kind, skips build folders", () => {
    const store = createFileStore(folder);
    store.write("a.portfolio.json", "{}");
    store.write("mods/x/module.json", "{}");
    store.write("b.ci.json", "{}");
    fs.mkdirSync(path.join(folder, "node_modules"));
    fs.writeFileSync(path.join(folder, "node_modules", "c.json"), "{}");
    fs.writeFileSync(path.join(folder, "notes.txt"), "x");
    expect(store.list().map((f) => [f.path, f.kind])).toEqual([
      ["a.portfolio.json", "portfolio"],
      ["b.ci.json", "ci"],
      ["mods/x/module.json", "module"],
    ]);
  });

  it("writes only what was read: a change in between is refused", () => {
    const store = createFileStore(folder);
    const { version } = store.write("a.json", '{"a":1}');
    expect(store.read("a.json")).toEqual({
      path: "a.json",
      content: '{"a":1}',
      version,
    });
    fs.writeFileSync(path.join(folder, "a.json"), '{"a":2}');
    expect(status(() => store.write("a.json", '{"a":3}', version))).toBe(409);
    const current = store.read("a.json");
    const saved = store.write("a.json", '{"a":3}', current.version);
    expect(saved.version).not.toBe(current.version);
    // creating needs a free name
    expect(status(() => store.write("a.json", "{}"))).toBe(409);
  });

  it("never leaves the folder and edits only json", () => {
    const store = createFileStore(folder);
    for (const p of [
      "../x.json",
      "a/../../x.json",
      "/x.json",
      "C:/x.json",
      "x.txt",
      "node_modules/a.json",
      "",
      "a//b.json",
    ])
      expect(
        status(() => store.write(p, "{}")),
        p,
      ).toBe(400);
    expect(status(() => store.read("..\\x.json"))).toBe(400);
  });

  it("renames and moves deleted files into the trash", () => {
    const store = createFileStore(folder);
    store.write("a.json", "{}");
    store.write("b.json", "{}");
    expect(status(() => store.rename("a.json", "b.json"))).toBe(409);
    store.rename("a.json", "sub/c.json");
    expect(store.list().map((f) => f.path)).toEqual(["b.json", "sub/c.json"]);
    const { trash } = store.remove("b.json");
    expect(trash).toMatch(/^\.trash\/.*_b\.json$/);
    expect(fs.existsSync(path.join(folder, trash))).toBe(true);
    expect(store.list().map((f) => f.path)).toEqual(["sub/c.json"]);
    expect(status(() => store.read("b.json"))).toBe(404);
  });

  it("knows the kinds", () => {
    expect(
      [
        "x.portfolio.json",
        "a/module.json",
        "x.module.json",
        "x.ci.json",
        "x.json",
      ].map(kindOf),
    ).toEqual(["portfolio", "module", "module", "ci", "json"]);
  });
});

describe("api", () => {
  const call = (api, method, url, { body, headers } = {}) =>
    new Promise((resolve) => {
      const req = new (require("stream").PassThrough)();
      Object.assign(req, {
        method,
        url,
        headers: { host: "localhost:3020", ...headers },
      });
      const res = {
        statusCode: 0,
        headers: {},
        setHeader(k, v) {
          this.headers[k] = v;
        },
        end(content) {
          resolve({
            status: this.statusCode,
            headers: this.headers,
            body: Buffer.isBuffer(content)
              ? content.toString("utf8")
              : JSON.parse(content),
          });
        },
      };
      api(req, res, () => resolve({ status: "next" }));
      req.end(body === undefined ? undefined : JSON.stringify(body));
    });
  const change = { "x-ushell-designer": "1" };

  it("serves the store and protects it", async () => {
    prepareFolder(folder);
    const api = createApi(folder);
    expect((await call(api, "GET", "/other")).status).toBe("next");
    const list = await call(api, "GET", "/api/files");
    expect(list.body.files.map((f) => f.path)).toContain(
      "example.portfolio.json",
    );

    expect(
      (await call(api, "PUT", "/api/files/n.json", { body: { content: "{}" } }))
        .status,
    ).toBe(403);
    expect(
      (
        await call(api, "GET", "/api/files", {
          headers: { host: "evil.example:3020" },
        })
      ).status,
    ).toBe(403);
    const created = await call(api, "PUT", "/api/files/n.json", {
      body: { content: "{}" },
      headers: change,
    });
    expect(created.status).toBe(200);
    const read = await call(api, "GET", "/api/files/n.json");
    expect(read.body.content).toBe("{}");
    const stale = await call(api, "PUT", "/api/files/n.json", {
      body: { content: "[]", version: "old" },
      headers: change,
    });
    expect(stale).toMatchObject({
      status: 409,
      body: { error: "'n.json' was changed meanwhile." },
    });
    expect(
      (
        await call(api, "POST", "/api/files/n.json?rename", {
          body: { to: "m.json" },
          headers: change,
        })
      ).status,
    ).toBe(200);
    expect(
      (await call(api, "DELETE", "/api/files/m.json", { headers: change }))
        .status,
    ).toBe(200);
    expect((await call(api, "GET", "/api/files/m.json")).status).toBe(404);
  });

  it("shows pictures of the folder, nothing else", async () => {
    const api = createApi(folder);
    fs.mkdirSync(path.join(folder, "img"));
    fs.writeFileSync(path.join(folder, "img", "logo.svg"), "<svg/>");
    const picture = await call(api, "GET", "/api/pictures/img/logo.svg");
    expect(picture.status).toBe(200);
    expect(picture.body).toBe("<svg/>");
    expect(picture.headers["Content-Type"]).toBe("image/svg+xml");
    expect(picture.headers["Content-Security-Policy"]).toContain(
      "default-src 'none'",
    );
    expect(
      (await call(api, "GET", "/api/pictures/example.portfolio.json")).status,
    ).toBe(400);
    expect((await call(api, "GET", "/api/pictures/..%2Fx.png")).status).toBe(
      400,
    );
    expect(
      (
        await call(api, "PUT", "/api/pictures/img/logo.svg", {
          headers: change,
        })
      ).status,
    ).toBe(405);
    expect((await call(api, "GET", "/api/pictures/img/none.png")).status).toBe(
      404,
    );
  });

  it("fills only an empty folder with the starter files", () => {
    fs.writeFileSync(path.join(folder, "own.json"), "{}");
    prepareFolder(folder);
    expect(fs.readdirSync(folder)).toEqual(["own.json"]);
  });
});
