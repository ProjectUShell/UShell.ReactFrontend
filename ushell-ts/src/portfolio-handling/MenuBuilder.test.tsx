import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CommandDescription,
  ModuleDescription,
} from "ushell-portfoliodescription";

const portfolio: any = {};
vi.mock("./PortfolioManager", () => ({
  PortfolioManager: {
    GetPortfolio: () => portfolio,
    commandRequiresAuthentication: (c: any) =>
      !portfolio.anonymousAccess?.authIndependentCommands?.includes(
        c.uniqueCommandKey,
      ),
  },
}));
let authenticated = true;
vi.mock("../authentication/TokenService", () => ({
  TokenService: { isUiAuthenticated: () => authenticated },
}));

import { MenuBuilder } from "./MenuBuilder";

function command(
  key: string,
  menuFolder: string,
  extra: any = {},
): CommandDescription {
  return {
    uniqueCommandKey: key,
    label: key,
    menuFolder,
    commandType: "activate-workspace",
    ...extra,
  } as any;
}

function build(commands: CommandDescription[]) {
  const module = new ModuleDescription();
  module.commands = commands;
  return MenuBuilder.buildMenuFromModule(module, () => {});
}

beforeEach(() => {
  authenticated = true;
  for (const k of Object.keys(portfolio)) delete portfolio[k];
});

describe("MenuBuilder folders", () => {
  it("parses folder paths: '\\' separated, a leading 'root' is the top level", () => {
    expect(MenuBuilder.parseMenuFolder("root")).toEqual([]);
    expect(MenuBuilder.parseMenuFolder("root\\Admin")).toEqual(["Admin"]);
    expect(MenuBuilder.parseMenuFolder("Admin\\Users")).toEqual([
      "Admin",
      "Users",
    ]);
    expect(MenuBuilder.parseMenuFolder("Groot")).toEqual(["Groot"]);
    expect(MenuBuilder.parseMenuFolder(undefined)).toEqual([]);
  });

  it("nests sub folders exactly once (they used to appear on the top level as well)", () => {
    const menu = build([
      command("users", "Admin\\Security"),
      command("roles", "Admin\\Security"),
      command("home", "root"),
    ]);
    expect(menu.items.map((i) => i.id)).toEqual(["Admin", "home"]);
    const admin = menu.items[0];
    expect(admin.children!.map((i) => i.id)).toEqual(["Admin\\Security"]);
    expect(admin.children![0].children!.map((i) => i.id)).toEqual([
      "users",
      "roles",
    ]);
  });

  it("puts TopBar commands into the top bar and hides commands with menuFolder ''", () => {
    const menu = build([command("help", "TopBar"), command("tool", "")]);
    expect(menu.items).toEqual([]);
    expect(menu.topBarItems!.map((i) => i.id)).toEqual(["help"]);
  });
});

describe("MenuBuilder visibility", () => {
  it("evaluates Scope_ / NotScope_ against the scope values (initialValue)", () => {
    portfolio.applicationScope = [
      { name: "Tenant", initialValue: "A" },
      { name: "Year", initialValue: "" },
    ];
    expect(MenuBuilder.fullfillsRequiredTag("Scope_Tenant")).toBe(true);
    expect(MenuBuilder.fullfillsRequiredTag("Scope_Year")).toBe(false);
    expect(MenuBuilder.fullfillsRequiredTag("NotScope_Year")).toBe(true);
    expect(MenuBuilder.fullfillsRequiredTag("NotScope_Tenant")).toBe(false);
    expect(MenuBuilder.fullfillsRequiredTag("Scope_Unknown")).toBe(false);
  });

  it("hides commands that require authentication or a missing runtime tag", () => {
    authenticated = false;
    portfolio.anonymousAccess = { authIndependentCommands: ["public"] };
    portfolio.intialRuntimeTags = ["Admin"];
    const menu = build([
      command("public", "root"),
      command("private", "root"),
      command("publicAdmin", "root", {
        requiredRuntimeTagsForVisibility: ["Admin"],
      }),
    ]);
    expect(menu.items.map((i) => i.id)).toEqual(["public"]);
  });
});
