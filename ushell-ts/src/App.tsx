import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import "./styles/shell.css";
import {
  ColorMode,
  findMenuItem,
  loadShellMenuStates,
  loadShellSettings,
  saveShellMenuState,
  ShellLayout,
  ShellMenu,
  ShellMenuState,
  UShellCiDescription,
} from "ushell-common-components";
import { UsecaseState } from "ushell-modulebase";
import { CommandDescription } from "ushell-portfoliodescription";

import Workspace from "./workspace-handling/_Templates/Workspace";
import UsecaseModal from "./workspace-handling/_Templates/UsecaseModal";
import AppBreadcrumb, {
  AppBreadcrumbItem,
  forceBreadcrumbItem,
  pushBreadcrumbItem,
} from "./workspace-handling/_Molecules/AppBreadcrumb";
import { WorkspaceManager } from "./workspace-handling/WorkspaceManager";
import { PortfolioManager } from "./portfolio-handling/PortfolioManager";
import { PortfolioBasedMenuService } from "./portfolio-handling/PortfolioBasedMenuService";
import { PortfolioLoader } from "./portfolio-handling/PortfolioLoader";
import {
  ciForPreview,
  DesignerDraft,
  isDesignerPreview,
  listenForDrafts,
} from "./portfolio-handling/DesignerPreview";
import { WidgetHost } from "./portfolio-handling/WidgetHost";
import { TokenService } from "./authentication/TokenService";
import { DatasourceManager } from "./datasource-handling/DatasourceManager";
import SignInDialog from "./authentication/Components/SignInDialog";
import { startPopupSignIn } from "./authentication/Components/SignInPanel";
import { onSignInRequest, signInOptions } from "./authentication/signIn";
import { pickPortfolioLocation } from "./basePath";

const DEFAULT_LOGO = "ushell-whitebg.png";

/** what the shell shows when it was opened as OAuth redirect target inside a popup or iframe */
type LoginCallbackState = "none" | "closing" | "signedIn" | "failed";

/** the values the WorkspaceManager callbacks need - always the ones of the latest render */
interface LatestAppValues {
  menu: ShellMenu | null;
  portfolio: string | null;
  navigate: (url: string) => void;
}

const App = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const headless: boolean = searchParams.get("headless") != null;

  const [booted, setBooted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginCallbackState, setLoginCallbackState] =
    useState<LoginCallbackState>("none");
  const [menu, setMenu] = useState<ShellMenu | null>(null);
  const [ciDescription, setCiDescription] =
    useState<UShellCiDescription | null>(null);
  const [appBreadcrumbItems, setAppBreadcrumbItems] = useState<
    AppBreadcrumbItem[]
  >([]);
  const [modalUsecaseState, setModalUsecaseState] =
    useState<UsecaseState | null>(null);
  // bumped when a token changes in another document (login iframe/popup, other tab)
  const [tokenVersion, setTokenVersion] = useState(0);
  // the sign-in dialog of the user menu (the uid: its popup window was opened by the click)
  const [signIn, setSignIn] = useState<{ popupStartedFor?: string } | null>(
    null,
  );
  // the shell menu reads the active item from the local storage while rendering
  const [, setMenuStateVersion] = useState(0);

  // the portfolio comes from the url - or, right after an OAuth redirect, from the OAuth state
  const authTokenInfo = TokenService.tryGetAuthTokenInfo(
    window.location,
    searchParams,
  );
  const portfolio: string | null =
    searchParams.get("portfolio") ||
    authTokenInfo.stateFromUrlQuery?.portfolio ||
    null;

  const latest = useRef<LatestAppValues>({ menu, portfolio, navigate });
  // sign-in state the datastores were initialized with (their schemas need the token)
  const datastoresAuthState = useRef<boolean | null>(null);
  const [reloadingDatastores, setReloadingDatastores] = useState(false);
  latest.current = { menu, portfolio, navigate };

  // preview of the designer: portfolio, modules and CI come from the draft it sends
  const [preview] = useState<boolean>(() => isDesignerPreview());
  const [draft, setDraft] = useState<DesignerDraft | null>(null);
  useEffect(
    () =>
      preview
        ? listenForDrafts(setDraft, window, (path) =>
            // keeps ?designerPreview, so a reload stays a preview
            latest.current.navigate("/" + path + window.location.search),
          )
        : undefined,
    [preview],
  );

  // boot: portfolio + modules -> OAuth response -> datastores -> menu
  useEffect(() => {
    if (preview && !draft) return;
    let cancelled = false;
    const portfolioLocation = pickPortfolioLocation();
    setBooted(false);
    setError(null);

    (async () => {
      try {
        const loaded = await PortfolioLoader.loadModuleDescription(
          portfolioLocation,
          portfolio,
          draft,
        );
        if (cancelled) return;
        PortfolioManager.SetPortfolioLocation(portfolioLocation);
        PortfolioManager.SetModule(loaded.portfolio, loaded.module);
        const ci = await PortfolioLoader.loadCiDescription(
          loaded.portfolio,
          portfolioLocation,
          draft,
        );
        if (cancelled) return;
        setCiDescription(preview ? ciForPreview(ci) : ci);

        if (portfolio && !searchParams.get("portfolio")) {
          searchParams.set("portfolio", portfolio);
        }
        const tokenResult = await TokenService.resolveAuthTokenInfo(
          authTokenInfo,
          searchParams,
          setSearchParams,
        );
        if (cancelled) return;
        if (!tokenResult.noParams) {
          if (tokenResult.wasPopup) {
            // the popup did its job: the opener sees the token in the local storage
            setLoginCallbackState("closing");
            window.close();
            return;
          }
          if (window.self !== window.top) {
            // OAuth redirect inside the login iframe: the embedding shell takes over
            setLoginCallbackState(tokenResult.success ? "signedIn" : "failed");
            return;
          }
          if (!tokenResult.success) {
            throw new Error("The sign-in could not be completed.");
          }
        }

        await DatasourceManager.Instance().init();
        if (cancelled) return;
        datastoresAuthState.current = TokenService.isUiAuthenticated();
        TokenService.setRuntimeTagsFromTokenScopes();
        setMenu(PortfolioBasedMenuService.buildMenuFromModule());
        setBooted(true);
      } catch (err) {
        if (cancelled) return;
        console.error(
          `Error loading portfolio '${portfolio ?? "default"}' (portfolio location: ${portfolioLocation})`,
          err,
        );
        setError(
          "Error loading the portfolio. Please check the console for more details.",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
    // the OAuth parameters are read once per portfolio (they are removed from the url afterwards)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolio, draft]);

  // tokens written by the login iframe/popup (or another tab) arrive as storage events
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.includes("token_")) {
        setTokenVersion((v) => v + 1);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // after signing in or out: reload the datastores (their schemas need the token) and rebuild the
  // menu (commands can require authentication or runtime tags from the token scopes)
  const uiAuthenticated: boolean = booted && TokenService.isUiAuthenticated();
  useEffect(() => {
    if (!booted) return;
    let cancelled = false;
    (async () => {
      if (datastoresAuthState.current !== uiAuthenticated) {
        setReloadingDatastores(true);
        try {
          await DatasourceManager.Instance().init();
        } catch (err) {
          console.error(
            "Reloading the datastores after sign-in/out failed",
            err,
          );
        }
        if (cancelled) return;
        datastoresAuthState.current = uiAuthenticated;
        setReloadingDatastores(false);
      }
      TokenService.setRuntimeTagsFromTokenScopes();
      setMenu(PortfolioBasedMenuService.buildMenuFromModule());
    })();
    return () => {
      cancelled = true;
    };
  }, [booted, uiAuthenticated, tokenVersion]);

  // "Sign in" of the user menu: one way that opens a window of its own starts it right away (the
  // browser allows popups only within the click), else the dialog shows the sign-in page
  useEffect(
    () =>
      onSignInRequest(() => {
        const options = signInOptions();
        if (options.length == 1 && options[0].popup) {
          startPopupSignIn(options[0], latest.current.portfolio);
          setSignIn({ popupStartedFor: options[0].tokenSourceUid });
        } else {
          setSignIn({});
        }
      }),
    [],
  );

  // signed in: the start page with the menu of the signed-in user (a page that asked for the
  // sign-in itself stays)
  const onSignedIn = () => {
    setSignIn(null);
    setTokenVersion((v) => v + 1);
    PortfolioManager.GetWorkspaceManager().navigateSafe(
      portfolio ? "/?portfolio=" + encodeURIComponent(portfolio) : "/",
    );
  };
  const onLoginRoute: boolean = /\/login\/?$/.test(location.pathname);
  useEffect(() => {
    if (uiAuthenticated && onLoginRoute) {
      navigate(
        portfolio ? "/?portfolio=" + encodeURIComponent(portfolio) : "/",
        { replace: true },
      );
    }
  }, [uiAuthenticated, onLoginRoute, portfolio, navigate]);

  // the workspace can be there before its menu entry (after a reload or signing in)
  useEffect(() => {
    if (menu) PortfolioManager.GetWorkspaceManager().refreshActiveMenuItem();
  }, [menu]);

  if (loginCallbackState !== "none") {
    return (
      <div className="h-screen w-screen flex items-center justify-center p-4 text-center">
        {loginCallbackState === "failed"
          ? "The sign-in could not be completed."
          : loginCallbackState === "signedIn"
            ? "Signed in."
            : "Closing..."}
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen w-screen flex items-center justify-center">
        <div className="text-red-500 text-lg">{error}</div>
      </div>
    );
  }

  if (!booted || !PortfolioManager.GetPortfolio()) {
    return (
      <div className="w-screen h-screen flex p-4">
        Loading {portfolio ? `portfolio '${portfolio}'` : "default portfolio"}
        ...
      </div>
    );
  }

  bindWorkspaceManager(PortfolioManager.GetWorkspaceManager(), latest, {
    setMenu,
    setModalUsecaseState,
    setAppBreadcrumbItems,
    rerenderMenu: () => setMenuStateVersion((v) => v + 1),
  });

  // widgets must not start with the datastores of the previous sign-in state
  const datastoresReady: boolean =
    !reloadingDatastores && datastoresAuthState.current === uiAuthenticated;
  const workspace = datastoresReady ? (
    <Workspace></Workspace>
  ) : (
    <div className="p-4">Loading...</div>
  );

  if (headless) {
    return (
      <div className="h-screen w-screen flex flex-col overflow-hidden font-custom antialiased bg-backgroundtwo dark:bg-backgroundtwodark text-textone dark:text-textonedark">
        {workspace}
      </div>
    );
  }

  const currentPortfolio = PortfolioManager.GetPortfolio();
  const isDark: boolean = loadShellSettings().colorMode == ColorMode.Dark;
  // the CI description of the product wins over the logos of the portfolio
  const logoUrl: string | undefined = isDark
    ? ciDescription?.logoUrlDark || currentPortfolio.logoUrlDark
    : ciDescription?.logoUrlLight || currentPortfolio.logoUrlLight;

  return (
    <ShellLayout
      title={
        <div className="flex items-center content-center">
          <img
            src={logoUrl && logoUrl.trim() !== "" ? logoUrl : DEFAULT_LOGO}
            style={{ height: "30px" }}
            alt={currentPortfolio.applicationTitle}
            onClick={() => {
              const homeWorkspaceKey: string =
                currentPortfolio.landingWorkspaceName;
              if (homeWorkspaceKey?.startsWith("activate")) {
                WidgetHost.fireEvent1(homeWorkspaceKey, {});
              } else {
                PortfolioManager.GetWorkspaceManager().navigateSafe("/");
              }
              setAppBreadcrumbItems([]);
            }}
            className="cursor-pointer"
          />
          <p>{currentPortfolio.applicationTitle}</p>
          <div>
            <AppBreadcrumb items={appBreadcrumbItems}></AppBreadcrumb>
          </div>
        </div>
      }
      shellMenu={menu || { items: [] }}
      ciDescription={ciDescription}
    >
      {workspace}
      <SignInDialog
        open={!!signIn && !uiAuthenticated}
        portfolio={portfolio}
        popupStartedFor={signIn?.popupStartedFor}
        onClose={() => setSignIn(null)}
        onSignedIn={onSignedIn}
      />
      {modalUsecaseState && (
        <UsecaseModal
          usecaseState={modalUsecaseState}
          terminate={() => {
            PortfolioManager.GetWorkspaceManager().terminateModal(
              modalUsecaseState,
            );
          }}
        ></UsecaseModal>
      )}
    </ShellLayout>
  );
};

/**
 * Connects the (non-React) WorkspaceManager with the App state. The callbacks are stable and read
 * the latest values through `latest`, so binding them again on every render is harmless; it is
 * needed because a new WorkspaceManager is created whenever a portfolio is loaded.
 */
function bindWorkspaceManager(
  wm: WorkspaceManager,
  latest: React.MutableRefObject<LatestAppValues>,
  state: {
    setMenu: (m: ShellMenu) => void;
    setModalUsecaseState: (s: UsecaseState | null) => void;
    setAppBreadcrumbItems: React.Dispatch<
      React.SetStateAction<AppBreadcrumbItem[]>
    >;
    rerenderMenu: () => void;
  },
) {
  if ((wm as any).__boundToApp) return;
  (wm as any).__boundToApp = true;

  wm.navigateMethod = (url: string) => {
    let targetUrl = url;
    if (url === "//") {
      targetUrl = "/";
    } else if (!url.startsWith("/") && !url.startsWith("http")) {
      targetUrl = "/" + url;
    }
    const portfolio = latest.current.portfolio;
    if (portfolio && !targetUrl.includes("portfolio=")) {
      targetUrl +=
        (targetUrl.includes("?") ? "&" : "?") +
        "portfolio=" +
        encodeURIComponent(portfolio);
    }
    latest.current.navigate(targetUrl);
  };

  wm.onAppScopeChangedMethod = () => {
    state.setModalUsecaseState(null);
    DatasourceManager.Instance()
      .init()
      .then(() =>
        state.setMenu(PortfolioBasedMenuService.buildMenuFromModule()),
      )
      .catch((err) =>
        console.error(
          "Reloading the datastores after a scope change failed",
          err,
        ),
      );
  };

  wm.activateModalMethod = (s: UsecaseState) => state.setModalUsecaseState(s);
  wm.deactivateModalMethod = () => state.setModalUsecaseState(null);

  wm.trySetActiveMenuItemMethod = (workspaceKey: string) => {
    const menu = latest.current.menu;
    if (!menu) return;
    const menuState = loadDefaultShellMenuState();
    if (!menuState) return;

    let activeItemId = "";
    if (workspaceKey) {
      const matchingCommand: CommandDescription | undefined =
        PortfolioManager.GetModule().commands.find(
          (c) =>
            c.targetWorkspaceKey == workspaceKey &&
            findMenuItem(menu.items, c.uniqueCommandKey) !== undefined,
        );
      if (!matchingCommand) return;
      activeItemId = matchingCommand.uniqueCommandKey;
    }
    if (menuState.activeItemId === activeItemId) return;
    menuState.activeItemId = activeItemId;
    saveShellMenuState(menuState, true);
    state.rerenderMenu();
  };

  wm.pushBreadcrumbItemMethod = (id, label, command) =>
    state.setAppBreadcrumbItems((items) =>
      pushBreadcrumbItem(items, { id, label, onClicked: command }),
    );

  wm.forceBreadcrumbItemMethod = (id) =>
    state.setAppBreadcrumbItems((items) => forceBreadcrumbItem(items, id));

  wm.activateBreadcrumbItemMethod = (id) => {
    if (id == "") state.setAppBreadcrumbItems([]);
  };
}

function loadDefaultShellMenuState(): ShellMenuState | undefined {
  return loadShellMenuStates().find((s) => s.id == "");
}

export default App;
