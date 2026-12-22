import React from "react";
import { ChevronDownIcon, ShellMenu } from "ushell-common-components";
import {
  ApplicationScopeEntry,
  CommandDescription,
  ModuleDescription,
} from "ushell-portfoliodescription";
import { PortfolioManager } from "./PortfolioManager";
import { MenuBuilder } from "./MenuBuilder";
import {
  OpenUsecaseCount,
  UsecaseInstanceDropdownButton,
  UsecaseInstanceDropdownContent,
} from "../workspace-handling/_Molecules/UsecaseInstanceDropdown";
import { TokenService } from "../authentication/TokenService";
import { requestSignIn } from "../authentication/signIn";
import { DatasourceManager } from "../datasource-handling/DatasourceManager";
import AppScopeDropdown from "./_Molecules/AppScopeDropdown";

export class PortfolioBasedMenuService {
  public static buildMenuFromModule(): ShellMenu {
    const module: ModuleDescription = PortfolioManager.GetModule();
    const result1: ShellMenu = MenuBuilder.buildMenuFromModule(
      module,
      (command: CommandDescription, e: any) =>
        PortfolioManager.GetWorkspaceManager().executeCommand(command, e, {}),
    );
    if (!result1.topBarItems) {
      result1.topBarItems = [];
    }

    PortfolioBasedMenuService.appendAuthItem(result1);
    PortfolioBasedMenuService.appendUsecaseInstanceDropdown(result1);
    PortfolioBasedMenuService.appendAppScopeItems(result1);

    return result1;
  }

  private static appendUsecaseInstanceDropdown(result1: ShellMenu) {
    result1.topBarItems?.unshift({
      icon: (
        <UsecaseInstanceDropdownButton
          workspaceManager={PortfolioManager.GetWorkspaceManager()}
        ></UsecaseInstanceDropdownButton>
      ),
      dropdown: (
        <UsecaseInstanceDropdownContent
          workspaceManager={PortfolioManager.GetWorkspaceManager()}
        ></UsecaseInstanceDropdownContent>
      ),
      id: "UsecaseInstanceDropdown",
      label: "Open use cases",
      badge: (
        <OpenUsecaseCount
          workspaceManager={PortfolioManager.GetWorkspaceManager()}
        ></OpenUsecaseCount>
      ),
    });
  }

  private static appendAppScopeItems(result1: ShellMenu) {
    const appScopes: ApplicationScopeEntry[] | null =
      PortfolioManager.GetPortfolio().applicationScope;
    if (appScopes) {
      appScopes.forEach((entry: ApplicationScopeEntry) => {
        if (entry.isVisible) {
          result1.topBarItems?.unshift({
            icon: (
              <>
                {entry.switchScopeCommand && (
                  <button
                    className=" relative align-middle"
                    onClick={() =>
                      PortfolioManager.GetWorkspaceManager().executeCommandByKey(
                        entry.switchScopeCommand || "",
                        null,
                      )
                    }
                  >
                    <div className="flex gap-1 items-center content-center text-sm">
                      <p>{entry.label}:</p>
                      <p>
                        {DatasourceManager.pickAppScopeValueLabel(
                          entry.initialValue || "Empty",
                        )}
                      </p>
                      <ChevronDownIcon
                        size={1.2}
                        strokeWidth={3}
                      ></ChevronDownIcon>
                    </div>
                  </button>
                )}
                {entry.knownValues &&
                Object.keys(entry.knownValues).length > 0 ? (
                  <AppScopeDropdown entry={entry}></AppScopeDropdown>
                ) : null}
              </>
            ),
            id: entry.name,
          });
        }
      });
    }
  }

  /** the signed-in user for the avatar menu of the top bar */
  private static appendAuthItem(result1: ShellMenu) {
    const authInfo: {
      primaryUiTokenSourceUid: string | null;
      isAuthenticated: Boolean;
    } = TokenService.getUiAuthenticatedInfo();
    if (!authInfo.primaryUiTokenSourceUid) return;
    const uid: string = authInfo.primaryUiTokenSourceUid;
    if (!authInfo.isAuthenticated) {
      result1.user = {
        signedIn: false,
        // the shell opens its sign-in dialog; without the shell (tests) the sign-in page
        onSignIn: () => {
          if (!requestSignIn()) {
            PortfolioManager.GetWorkspaceManager().navigateSafe("/login");
          }
        },
      };
      return;
    }
    const claims: any = TokenService.getTokenAndContentSync(uid)?.content ?? {};
    result1.user = {
      signedIn: true,
      ...userNameOf(claims),
      onSignOut: () => {
        TokenService.deleteToken(uid);
        PortfolioManager.GetInstance().deleteAppScopeCache();
        PortfolioManager.GetWorkspaceManager().navigateSafe("/");
      },
    };
  }
}

/** name and second line of a user from the claims of the token (names first, ids last) */
export function userNameOf(claims: any): { name?: string; detail?: string } {
  const text = (v: any): string | undefined =>
    typeof v == "string" && v.trim() != "" ? v.trim() : undefined;
  const fullName: string | undefined =
    text(claims?.name) ??
    text([claims?.given_name, claims?.family_name].filter(Boolean).join(" "));
  const login: string | undefined =
    text(claims?.preferred_username) ??
    text(claims?.unique_name) ??
    text(claims?.upn) ??
    text(claims?.email);
  const sub: string | undefined = text(claims?.sub);
  // a bare id is no name: the menu says 'Signed in' and shows the id below
  const name: string | undefined = fullName ?? login;
  const detail: string | undefined =
    fullName && login ? login : sub != name ? sub : undefined;
  return { name, detail };
}
