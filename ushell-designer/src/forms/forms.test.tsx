import React, { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CiForm from "../ci/CiForm";
import PortfolioForm from "../portfolio/PortfolioForm";
import PreviewPane, { previewAddress } from "../preview/PreviewPane";
import { JsonObject } from "../model/jsonDocument";

function Host<P extends object>({
  Form,
  initial,
  seen,
  ...rest
}: {
  Form: React.FC<any>;
  initial: JsonObject;
  seen: (v: JsonObject) => void;
} & P) {
  const [value, setValue] = useState(initial);
  return (
    <Form
      path="default.portfolio.json"
      value={value}
      onChange={(v: JsonObject) => {
        setValue(v);
        seen(v);
      }}
      {...rest}
    />
  );
}

const index = {
  files: [
    { path: "m/module.json", kind: "module", size: 1, modified: "" },
    { path: "b.ci.json", kind: "ci", size: 1, modified: "" },
  ],
  modules: { "m/module.json": { workspaces: [{ workspaceKey: "m.Start" }] } },
} as any;

describe("portfolio form", () => {
  it("shows the token sources the server adds, and that none are known yet", () => {
    const { rerender } = render(
      <PortfolioForm
        path="a.portfolio.json"
        value={{}}
        onChange={() => {}}
        index={index}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Sign-in/ }));
    expect(screen.getByText(/as soon as it has loaded/)).toBeTruthy();
    rerender(
      <PortfolioForm
        path="a.portfolio.json"
        value={{}}
        onChange={() => {}}
        index={index}
        servedTokenSources={[
          {
            uid: "u1",
            label: "Logon (System-User)",
            issueMode: "OAUTH_IMPLICIT_FLOW",
            authEndpointUrl: "/oauth2/authorize",
            primaryUi: true,
          },
        ]}
      />,
    );
    const list = screen.getByRole("list", {
      name: "Token sources of the server",
    });
    expect(list.textContent).toContain("Logon (System-User)");
    expect(list.textContent).toContain("sign-in of the user interface");
    expect(list.textContent).toContain(
      "OAUTH_IMPLICIT_FLOW, /oauth2/authorize, u1",
    );
  });

  it("edits properties, keeps unknown ones and orders modules", () => {
    const seen = vi.fn();
    render(
      <Host
        Form={PortfolioForm}
        initial={{
          applicationTitle: "A",
          own: 1,
          moduleDescriptionUrls: ["x", "m/module.json"],
        }}
        seen={seen}
        index={index}
      />,
    );
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "B" },
    });
    expect(seen).toHaveBeenLastCalledWith({
      applicationTitle: "B",
      own: 1,
      moduleDescriptionUrls: ["x", "m/module.json"],
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Move m/module.json up" }),
    );
    expect(seen.mock.lastCall![0].moduleDescriptionUrls).toEqual([
      "m/module.json",
      "x",
    ]);
    // proposals of the folder
    const options = Array.from(
      document.querySelectorAll("datalist option"),
    ).map((o) => (o as HTMLOptionElement).value);
    expect(options).toEqual(
      expect.arrayContaining(["m.Start", "b.ci.json", "m/module.json"]),
    );
    // empty optional texts disappear
    fireEvent.change(screen.getByLabelText("Start page"), {
      target: { value: "m.Start" },
    });
    fireEvent.change(screen.getByLabelText("Start page"), {
      target: { value: "" },
    });
    expect("landingWorkspaceName" in seen.mock.lastCall![0]).toBe(false);
  });

  it("signs in with token sources", () => {
    const seen = vi.fn();
    render(
      <Host
        Form={PortfolioForm}
        initial={{ authTokenConfigs: { t1: { clientId: "c" } } }}
        seen={seen}
        index={index}
      />,
    );
    // collapsed without sign-in
    fireEvent.click(
      screen.getByRole("button", { name: /^Sign-in/, expanded: false }),
    );
    fireEvent.click(screen.getByRole("button", { name: "New token source" }));
    const group = screen.getByRole("group", {
      name: "Sign-in of the user interface",
    });
    fireEvent.click(
      within(group).getByRole("button", { name: /Add token source/ }),
    );
    fireEvent.change(within(group).getByLabelText("Token source 1"), {
      target: { value: "t1" },
    });
    expect(seen.mock.lastCall![0].authenticatedAccess).toEqual({
      primaryUiTokenSources: ["t1"],
    });
    expect(Object.keys(seen.mock.lastCall![0].authTokenConfigs)).toHaveLength(
      2,
    );
  });
});

describe("CI form", () => {
  it("chooses template, look and color by pictures", () => {
    const seen = vi.fn();
    render(<Host Form={CiForm} initial={{ look: "business" }} seen={seen} />);
    const templates = screen.getByRole("radiogroup", { name: "Page template" });
    fireEvent.click(within(templates).getByRole("radio", { name: "Icon bar" }));
    expect(seen).toHaveBeenLastCalledWith({
      look: "business",
      template: "icon-bar",
    });
    fireEvent.click(
      within(screen.getByRole("radiogroup", { name: "Look" })).getByRole(
        "radio",
        { name: "Vivid" },
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Teal" }));
    expect(seen).toHaveBeenLastCalledWith({
      look: "vivid",
      template: "icon-bar",
      primaryColor: "#0e7c7b",
    });
    fireEvent.click(screen.getByRole("switch", { name: /Menu search/ }));
    expect(seen.mock.lastCall![0].templateOptions).toEqual({
      menuSearch: false,
    });
    fireEvent.change(screen.getByLabelText("Primary color (CSS)"), {
      target: { value: "notacolor" },
    });
    expect(
      screen.getByText("The browser does not know this color."),
    ).toBeInTheDocument();
  });
});

describe("preview", () => {
  it("names the portfolio in the address", () => {
    expect(
      previewAddress("http://localhost:3000/", "sales/a.portfolio.json"),
    ).toBe(
      "http://localhost:3000/?designerPreview&portfolio=sales%2Fa.portfolio",
    );
  });

  it("sends the draft only when the shell in the frame asks", () => {
    render(
      <PreviewPane
        draft={{ portfolio: { applicationTitle: "A" } }}
        portfolioPath="a.portfolio.json"
      />,
    );
    const frame = screen.getByTitle(
      "Preview of the shell",
    ) as HTMLIFrameElement;
    const post = vi.spyOn(frame.contentWindow!, "postMessage");
    window.dispatchEvent(
      new MessageEvent("message", {
        source: window,
        origin: "http://localhost:3000",
        data: { type: "ushell-preview-ready" },
      }),
    );
    window.dispatchEvent(
      new MessageEvent("message", {
        source: frame.contentWindow,
        origin: "http://evil.example",
        data: { type: "ushell-preview-ready" },
      }),
    );
    expect(post).not.toHaveBeenCalled();
    window.dispatchEvent(
      new MessageEvent("message", {
        source: frame.contentWindow,
        origin: "http://localhost:3000",
        data: { type: "ushell-preview-ready" },
      }),
    );
    expect(post).toHaveBeenCalledWith(
      {
        type: "ushell-designer-draft",
        draft: { portfolio: { applicationTitle: "A" } },
      },
      "http://localhost:3000",
    );
  });

  it("passes on the token sources of the server only from its own frame", () => {
    const served = vi.fn();
    render(
      <PreviewPane
        draft={{ portfolio: {} }}
        portfolioPath="a.portfolio.json"
        onServedTokenSources={served}
      />,
    );
    const frame = screen.getByTitle(
      "Preview of the shell",
    ) as HTMLIFrameElement;
    const tokenSources = [{ uid: "u1", label: "L", primaryUi: true }];
    const message = (source: any, origin: string, data: any) =>
      window.dispatchEvent(
        new MessageEvent("message", { source, origin, data }),
      );
    message(window, "http://localhost:3000", {
      type: "ushell-preview-sign-in",
      tokenSources,
    });
    message(frame.contentWindow, "http://evil.example", {
      type: "ushell-preview-sign-in",
      tokenSources,
    });
    message(frame.contentWindow, "http://localhost:3000", {
      type: "ushell-preview-sign-in",
      tokenSources: "no list",
    });
    expect(served).not.toHaveBeenCalled();
    message(frame.contentWindow, "http://localhost:3000", {
      type: "ushell-preview-sign-in",
      tokenSources,
    });
    expect(served).toHaveBeenCalledWith(tokenSources);
  });
});
