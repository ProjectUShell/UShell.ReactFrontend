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
  UsecaseInstanceDropdownButton,
  UsecaseInstanceDropdownContent,
} from "../workspace-handling/_Molecules/UsecaseInstanceDropdown";
import { TokenService } from "../authentication/TokenService";
import { DatasourceManager } from "../datasource-handling/DatasourceManager";
import AppScopeDropdown from "./_Molecules/AppScopeDropdown";
import UserCircleIcon from "./_Icons/UserCircleIcon";
import UserPlusIcon from "./_Icons/UserPlusIcon";
import UserMinusIcon from "./_Icons/UserMinusIcon";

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

  private static appendAuthItem(result1: ShellMenu) {
    const authInfo: {
      primaryUiTokenSourceUid: string | null;
      isAuthenticated: Boolean;
    } = TokenService.getUiAuthenticatedInfo();
    if (authInfo.primaryUiTokenSourceUid) {
      const tokenAndContent = TokenService.getTokenAndContentSync(
        authInfo.primaryUiTokenSourceUid,
      );

      result1.topBarItems?.unshift({
        icon: <UserCircleIcon size={1.2}></UserCircleIcon>,
        dropdown: (
          <div
            className=" bg-menu dark:bg-menuDark flex flex-col border
           border-contentBorder dark:border-contentBorderDark"
          >
            {authInfo.isAuthenticated ? (
              <>
                <p className="font-semibold m-4">
                  Signed in as {(tokenAndContent?.content as any)?.sub || ""}
                </p>
                <button
                  className="flex gap-2 items-center align-middle p-3
                  shadow border-t border-contentBorder dark:border-contentBorderDark
                   bg-content dark:bg-contentDark hover:bg-contentHover dark:hover:bg-contentHoverDark"
                  onClick={() => {
                    TokenService.deleteToken(authInfo.primaryUiTokenSourceUid!);
                    PortfolioManager.GetInstance().deleteAppScopeCache();
                    PortfolioManager.GetWorkspaceManager().navigateSafe("/");
                  }}
                >
                  <UserMinusIcon size={1.8}></UserMinusIcon>
                  <p>Sign out</p>
                </button>
              </>
            ) : (
              <>
                <p className="font-semibold m-4">You are not signed in</p>
                <button
                  className="flex gap-2 items-center align-middle p-3
                  shadow border-t border-contentBorder dark:border-contentBorderDark
                   bg-content dark:bg-contentDark hover:bg-contentHover dark:hover:bg-contentHoverDark"
                  onClick={() =>
                    PortfolioManager.GetWorkspaceManager().navigateSafe(
                      "/login",
                    )
                  }
                >
                  <UserPlusIcon size={1.8}></UserPlusIcon>
                  <p>Sign in</p>
                </button>
              </>
            )}
          </div>
        ),
        id: "Logoff",
      });
    }
  }
}
