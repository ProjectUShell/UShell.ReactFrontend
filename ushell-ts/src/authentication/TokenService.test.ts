import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const portfolio: any = {};
const tokenConfigs: any = {};
vi.mock("../portfolio-handling/PortfolioManager", () => ({
  PortfolioManager: {
    GetPortfolio: () => portfolio,
    tryGetAuthTokenConfig: (uid: string) => tokenConfigs[uid] ?? null,
  },
}));

import { TokenService } from "./TokenService";

function base64url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
function jwt(payload: object): string {
  return `${base64url('{"alg":"none"}')}.${base64url(JSON.stringify(payload))}.sig`;
}
const now = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  localStorage.clear();
  for (const k of Object.keys(portfolio)) delete portfolio[k];
  for (const k of Object.keys(tokenConfigs)) delete tokenConfigs[k];
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("TokenService.tryGetJwtPayload", () => {
  it("decodes base64url payloads with UTF-8 content", () => {
    const token = jwt({ sub: "Jürgen Müller ~?>", exp: 1 });
    expect(TokenService.tryGetJwtPayload(token)).toEqual({
      sub: "Jürgen Müller ~?>",
      exp: 1,
    });
  });

  it("returns null for anything that is not a JWT", () => {
    expect(TokenService.tryGetJwtPayload("opaque-token")).toBeNull();
    expect(TokenService.tryGetJwtPayload("a.%%%.b")).toBeNull();
  });
});

describe("TokenService.getToken", () => {
  it("drops an expired token instead of returning it once more", () => {
    TokenService.setToken("src", jwt({ exp: now() - 10 }));
    expect(TokenService.getToken("src")).toBeNull();
    expect(TokenService.isAuthenticated("src")).toBe(false);
  });

  it("keeps valid and opaque tokens", () => {
    const valid = jwt({ exp: now() + 3600 });
    TokenService.setToken("a", valid);
    TokenService.setToken("b", "opaque");
    expect(TokenService.getToken("a")).toBe(valid);
    expect(TokenService.getToken("b")).toBe("opaque");
  });
});

describe("TokenService.buildOAuthUrl", () => {
  it("encodes all parameters and separates multiple scopes with spaces", () => {
    const url = TokenService.buildOAuthUrl(
      {
        authEndpointUrl: "https://login.example/authorize?tenant=x",
        clientId: "my client",
        claims: { _: "openid", api: "read" },
      } as any,
      "https://app.example/shell/?a=1&b=2",
      "src-1",
      "demo",
      false,
    )!;
    const parsed = new URL(url);
    expect(parsed.searchParams.get("tenant")).toBe("x");
    expect(parsed.searchParams.get("client_id")).toBe("my client");
    expect(parsed.searchParams.get("redirect_uri")).toBe(
      "https://app.example/shell/?a=1&b=2",
    );
    expect(parsed.searchParams.get("scope")).toBe("openid api:read");
    expect(JSON.parse(atob(parsed.searchParams.get("state")!))).toEqual({
      tokenSourceUid: "src-1",
      portfolio: "demo",
      popup: false,
    });
  });
});

describe("TokenService.getTokenFromCode", () => {
  it("returns null when the token endpoint fails (it used to store a fake 'token_todo')", async () => {
    tokenConfigs["src"] = {
      retrieveEndpointUrl: "https://login.example/token",
      clientId: "c",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 500 })),
    );
    expect(await TokenService.getTokenFromCode("code", "src")).toBeNull();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    expect(await TokenService.getTokenFromCode("code", "src")).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("TokenService.setRuntimeTagsFromTokenScopes", () => {
  it("derives runtime tags from the token scopes and removes them again after sign-out", () => {
    portfolio.intialRuntimeTags = ["Declared"];
    portfolio.authenticatedAccess = {
      primaryUiTokenSources: ["ui"],
      runtimeTagsFromTokenScope: { Admin: "admin" },
    };
    TokenService.setToken("ui", jwt({ scope: "read admin" }));
    TokenService.setRuntimeTagsFromTokenScopes();
    expect(portfolio.intialRuntimeTags).toEqual(["Declared", "Admin"]);

    TokenService.deleteToken("ui");
    TokenService.setRuntimeTagsFromTokenScopes();
    expect(portfolio.intialRuntimeTags).toEqual(["Declared"]);
  });
});
