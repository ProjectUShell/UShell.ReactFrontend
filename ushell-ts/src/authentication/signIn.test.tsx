import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

const portfolio: any = {};
const configs: { [uid: string]: any } = {};
vi.mock("../portfolio-handling/PortfolioManager", () => ({
  PortfolioManager: {
    GetPortfolio: () => portfolio,
    tryGetAuthTokenConfig: (uid: string) => configs[uid] ?? null,
  },
}));
const tokens: { [uid: string]: string } = {};
const popups: string[] = [];
vi.mock("./TokenService", () => ({
  TokenService: {
    getToken: (uid: string) => tokens[uid] ?? null,
    buildOAuthUrl: (c: any, _r: string, uid: string) =>
      c.authEndpointUrl ? c.authEndpointUrl + "?source=" + uid : null,
    performPopupOAuthLogin: (uid: string) => popups.push(uid),
  },
}));

import {
  onSignInRequest,
  registerInlineSignIn,
  requestSignIn,
  signInOptions,
} from "./signIn";
import SignInPanel from "./Components/SignInPanel";
import SignInDialog from "./Components/SignInDialog";

function setSources(...sources: [string, any][]) {
  for (const k of Object.keys(configs)) delete configs[k];
  for (const [uid, config] of sources) configs[uid] = config;
  portfolio.authenticatedAccess = {
    primaryUiTokenSources: sources.map(([uid]) => uid).concat("unknown"),
  };
}

beforeEach(() => {
  for (const k of Object.keys(tokens)) delete tokens[k];
  popups.length = 0;
  setSources([
    "local",
    {
      authEndpointUrl: "/oauth2/authorize",
      localLogonNameInputLabel: "Username",
    },
  ]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("signInOptions", () => {
  it("offers the sources that have a configuration, labelled", () => {
    setSources(
      ["a", { displayLabel: "Logon (System-User)", authEndpointUrl: "/x" }],
      ["b", { localLogonNameInputLabel: "Username" }],
      ["c", { authEndpointRejectsIframe: true, displayIconUrl: "/c.png" }],
    );
    expect(
      signInOptions().map((o) => [o.tokenSourceUid, o.label, o.popup]),
    ).toEqual([
      ["a", "Logon (System-User)", false],
      ["b", "Sign in with username", false],
      ["c", "Sign in", true],
    ]);
    expect(signInOptions()[2].iconUrl).toBe("/c.png");
  });
});

describe("requestSignIn", () => {
  it("asks the listener, nobody listening is false, an inline sign-in is enough", () => {
    expect(requestSignIn()).toBe(false);
    const listener = vi.fn();
    const stop = onSignInRequest(listener);
    expect(requestSignIn()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    const unregister = registerInlineSignIn();
    expect(requestSignIn()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    unregister();
    stop();
    expect(requestSignIn()).toBe(false);
  });
});

describe("SignInPanel", () => {
  it("shows the page of the only way right away and notices the token", () => {
    vi.useFakeTimers();
    const onSignedIn = vi.fn();
    render(<SignInPanel portfolio={null} onSignedIn={onSignedIn} />);
    const frame = screen.getByTitle("Sign in with username");
    expect(frame.getAttribute("src")).toBe("/oauth2/authorize?source=local");
    expect(screen.queryByRole("group", { name: "Ways to sign in" })).toBeNull();

    act(() => vi.advanceTimersByTime(600));
    expect(onSignedIn).not.toHaveBeenCalled();
    tokens.local = "token";
    act(() => vi.advanceTimersByTime(600));
    act(() => vi.advanceTimersByTime(600));
    expect(onSignedIn).toHaveBeenCalledTimes(1);
  });

  it("lets choose between several ways and go back", () => {
    setSources(
      ["a", { displayLabel: "Company account", authEndpointUrl: "/a" }],
      [
        "b",
        { displayLabel: "Partner portal", authEndpointRejectsIframe: true },
      ],
    );
    render(<SignInPanel portfolio={null} />);
    const group = screen.getByRole("group", { name: "Ways to sign in" });
    expect(group.textContent).toContain("Company account");
    expect(group.textContent).toContain("Partner portal");

    fireEvent.click(screen.getByRole("button", { name: "Company account" }));
    expect(screen.getByTitle("Company account").getAttribute("src")).toBe(
      "/a?source=a",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Other ways to sign in" }),
    );

    // a page that refuses frames opens in a window of its own, within the click
    fireEvent.click(screen.getByRole("button", { name: "Partner portal" }));
    expect(popups).toEqual(["b"]);
    expect(screen.getByText(/window that has opened/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Open the window again" }),
    );
    expect(popups).toEqual(["b", "b"]);
  });

  it("says when no way to sign in is configured", () => {
    setSources();
    render(<SignInPanel portfolio={null} />);
    expect(screen.getByText(/No way to sign in is configured/)).toBeTruthy();
  });
});

describe("SignInDialog", () => {
  it("shows the sign-in page in a dialog that can be closed", () => {
    const onClose = vi.fn();
    render(
      <SignInDialog
        open
        portfolio={null}
        onClose={onClose}
        onSignedIn={() => {}}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Sign in" });
    expect(dialog.querySelector("iframe")).toBeTruthy();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
