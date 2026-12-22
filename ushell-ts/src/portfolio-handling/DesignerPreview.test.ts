import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ciForPreview,
  designerPreviewOrigins,
  DRAFT_MESSAGE,
  isDesignerPreview,
  listenForDrafts,
  READY_MESSAGE,
  SCHEMA_MESSAGE,
  sendSchemaToDesigner,
  sendServedSignInToDesigner,
  SHOW_MESSAGE,
  SIGN_IN_MESSAGE,
} from "./DesignerPreview";
import { PortfolioLoader } from "./PortfolioLoader";

const meta = (content: string) => {
  const m = document.createElement("meta");
  m.name = "designerOrigins";
  m.content = content;
  document.head.appendChild(m);
  return m;
};
afterEach(() =>
  document.head.querySelectorAll("meta").forEach((m) => m.remove()),
);

/** a window in a frame: parent and location of our choice */
const framed = (search: string) => {
  const parent = { postMessage: vi.fn() };
  const listeners: ((e: any) => void)[] = [];
  const win: any = {
    parent,
    location: { search },
    document,
    addEventListener: (_: string, l: any) => listeners.push(l),
    removeEventListener: vi.fn(),
  };
  return { win, parent, send: (e: any) => listeners.forEach((l) => l(e)) };
};

describe("designer preview", () => {
  it("shows workspaces the designer asks for, but no other addresses", () => {
    meta("http://localhost:3020");
    const { win, parent, send } = framed("?designerPreview");
    const shown: string[] = [];
    listenForDrafts(
      () => {},
      win,
      (p) => shown.push(p),
    );
    const ask = (path: any, origin = "http://localhost:3020") =>
      send({ source: parent, origin, data: { type: SHOW_MESSAGE, path } });
    ask("depot.Customers");
    ask("/todo.Tasks/abc-1");
    ask("https://evil.example");
    ask("//evil.example");
    ask("depot.Other", "http://evil.example");
    expect(shown).toEqual(["depot.Customers", "todo.Tasks/abc-1"]);
  });

  it("tells the designer the token sources of the server, without secrets", () => {
    const { win, parent } = framed("?designerPreview");
    meta("http://localhost:3020");
    const served: any = {
      authTokenConfigs: {
        "uid-1": {
          displayLabel: "Logon (System-User)",
          issueMode: "OAUTH_IMPLICIT_FLOW",
          authEndpointUrl: "/oauth2/authorize",
          clientId: "123",
          clientSecret: "secret",
          jwtSelfSignKey: "key",
        },
        "uid-2": {},
      },
      authenticatedAccess: { primaryUiTokenSources: ["uid-1"] },
    };
    sendServedSignInToDesigner(served, win);
    const message = parent.postMessage.mock.calls[0][0];
    expect(message).toEqual({
      type: SIGN_IN_MESSAGE,
      tokenSources: [
        {
          uid: "uid-1",
          label: "Logon (System-User)",
          issueMode: "OAUTH_IMPLICIT_FLOW",
          authEndpointUrl: "/oauth2/authorize",
          primaryUi: true,
        },
        {
          uid: "uid-2",
          label: null,
          issueMode: null,
          authEndpointUrl: null,
          primaryUi: false,
        },
      ],
    });
    expect(JSON.stringify(message)).not.toContain("secret");
    sendServedSignInToDesigner(null, win);
    expect(parent.postMessage.mock.calls[1][0].tokenSources).toEqual([]);
  });

  it("sends the schema of a data store only as preview", () => {
    const { win, parent } = framed("?designerPreview");
    const schema = { entities: [{ name: "Person", fields: [] }] };
    sendSchemaToDesigner("m.store", schema, win);
    expect(parent.postMessage).not.toHaveBeenCalled();
    meta("http://localhost:3020");
    sendSchemaToDesigner("m.store", schema, win);
    expect(parent.postMessage).toHaveBeenCalledWith(
      {
        type: SCHEMA_MESSAGE,
        datastoreKey: "m.store",
        schema,
      },
      "http://localhost:3020",
    );
  });

  it("is active only in a frame, with the parameter and an allowed designer", () => {
    expect(isDesignerPreview(framed("?designerPreview").win)).toBe(false);
    meta(
      "http://localhost:3020 javascript:alert(1) https://designer.example/path",
    );
    expect(designerPreviewOrigins()).toEqual(["http://localhost:3020"]);
    expect(isDesignerPreview(framed("?designerPreview").win)).toBe(true);
    expect(isDesignerPreview(framed("?other").win)).toBe(false);
    expect(isDesignerPreview(window)).toBe(false);
  });

  it("takes drafts only from the parent with an allowed origin", () => {
    meta("http://localhost:3020");
    const { win, parent, send } = framed("?designerPreview");
    const drafts: any[] = [];
    listenForDrafts((d) => drafts.push(d), win);
    expect(parent.postMessage).toHaveBeenCalledWith(
      { type: READY_MESSAGE },
      "http://localhost:3020",
    );
    const draft = { portfolio: { applicationTitle: "A" } };
    send({
      source: parent,
      origin: "http://evil.example",
      data: { type: DRAFT_MESSAGE, draft },
    });
    send({
      source: {},
      origin: "http://localhost:3020",
      data: { type: DRAFT_MESSAGE, draft },
    });
    send({
      source: parent,
      origin: "http://localhost:3020",
      data: { type: "other", draft },
    });
    send({
      source: parent,
      origin: "http://localhost:3020",
      data: { type: DRAFT_MESSAGE, draft: {} },
    });
    expect(drafts).toEqual([]);
    send({
      source: parent,
      origin: "http://localhost:3020",
      data: { type: DRAFT_MESSAGE, draft },
    });
    expect(drafts).toEqual([draft]);
  });

  it("shows the product defaults, not the user's choice", () => {
    expect(ciForPreview({ look: "vivid", allowTemplateChange: true })).toEqual({
      look: "vivid",
      allowUserCustomizing: false,
      allowTemplateChange: false,
    });
    expect(ciForPreview(null).allowUserCustomizing).toBe(false);
  });

  it("lays the draft over the delivered portfolio and loads only what it does not contain", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url: any) =>
        String(url).endsWith("default.portfolio.json")
          ? new Response(
              JSON.stringify({
                applicationTitle: "Served",
                authTokenConfigs: { t: {} },
                moduleDescriptionUrls: ["depot/module.json"],
              }),
            )
          : new Response(
              JSON.stringify({ usecases: [{ usecaseKey: "loaded:" + url }] }),
            ),
      );
    const own = { usecases: [{ usecaseKey: "draft.uc" }] } as any;
    const loaded = await PortfolioLoader.loadModuleDescription(
      "http://host/portfolio",
      null,
      {
        portfolio: {
          applicationTitle: "Draft",
          moduleDescriptionUrls: ["mine", "depot", "http://cdn/x.json"],
        } as any,
        modules: { mine: own },
      },
    );
    expect(loaded.portfolio.applicationTitle).toBe("Draft");
    expect(loaded.portfolio.authTokenConfigs).toEqual({ t: {} });
    expect(loaded.portfolio.moduleDescriptionUrls).toEqual([
      "mine/module.json",
      "depot/module.json",
      "http://cdn/x.json",
    ]);
    expect(loaded.module.usecases.map((u) => u.usecaseKey)).toEqual([
      "draft.uc",
      "loaded:http://host/depot/module.json",
      "loaded:http://cdn/x.json",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    fetchMock.mockRestore();

    // a portfolio the server does not know yet
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("", { status: 404 }),
    );
    const fresh = await PortfolioLoader.loadModuleDescription("/", "new", {
      portfolio: { moduleDescriptionUrls: [] } as any,
    });
    expect(fresh.portfolio.moduleDescriptionUrls).toEqual([]);
    expect(
      await PortfolioLoader.loadCiDescription(loaded.portfolio, "/", {
        portfolio: {} as any,
        ci: null,
      }),
    ).toBeNull();
    expect(
      await PortfolioLoader.loadCiDescription(loaded.portfolio, "/", {
        portfolio: {} as any,
        ci: { look: "elegant" },
      }),
    ).toEqual({ look: "elegant" });
  });
});
