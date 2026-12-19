import { AuthTokenConfig } from "ushell-portfoliodescription";
import { PortfolioManager } from "../portfolio-handling/PortfolioManager";
import { AuthTokenInfo, AuthTokenInfo2 } from "./AuthTokenInfo";

export class TokenResolveResult {
  public noParams: boolean = true;
  public success: boolean = false;
  public wasPopup: boolean = false;
}

export class TokenService {
  static performPopupOAuthLogin(
    tokenSourceUid: string,
    redirectUri: string,
    onClose: () => void,
    portfolio: string | null,
  ): void {
    if (!PortfolioManager.GetPortfolio().authTokenConfigs) {
      return;
    }

    const tokenConfig: AuthTokenConfig | null =
      PortfolioManager.tryGetAuthTokenConfig(tokenSourceUid);
    if (!tokenConfig) {
      return;
    }

    const oauthUrl: string | null = TokenService.buildOAuthUrl(
      tokenConfig,
      redirectUri,
      tokenSourceUid,
      portfolio,
      true,
    );
    if (!oauthUrl) {
      return;
    }

    const popup = window.open(oauthUrl, "popup", "popup=true");
    const checkPopup = setInterval(() => {
      if (TokenService.isAuthenticated(tokenSourceUid)) {
        clearInterval(checkPopup);
        popup?.close();
        onClose();
        return;
      }
      if (!popup || popup.closed) {
        clearInterval(checkPopup);
      }
    }, 1000);
  }

  static buildOAuthUrl(
    tokenConfig: AuthTokenConfig,
    redirectUri: string,
    tokenSourceUid: string,
    portfolio: string | null,
    popup: boolean,
  ): string | null {
    if (!tokenConfig.authEndpointUrl) {
      return null;
    }
    const params: any = this.buildParams(
      tokenConfig,
      redirectUri,
      tokenSourceUid,
      portfolio,
      popup,
    );
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) query.set(key, String(value));
    }
    const separator = tokenConfig.authEndpointUrl.includes("?") ? "&" : "?";
    return tokenConfig.authEndpointUrl + separator + query.toString();
  }
  public static applicationStateScopeDiscriminator: string =
    document.baseURI.substring(document.baseURI.indexOf("://") + 3);

  public static setToken(tokenSourceUid: string, token: string): Boolean {
    localStorage.setItem(
      TokenService.generateLocalStorageKey(tokenSourceUid),
      token,
    );
    return true;
  }

  /** the stored token of the source - null if there is none or it has expired (it is deleted then) */
  public static getToken(tokenSourceUid: string): string | null {
    const token = localStorage.getItem(
      TokenService.generateLocalStorageKey(tokenSourceUid),
    );
    if (token && TokenService.isTokenExpired(token)) {
      // TODO refresh token? For now an expired token is simply dropped
      console.warn(`Token of source ${tokenSourceUid} has expired.`);
      TokenService.deleteToken(tokenSourceUid);
      return null;
    }
    return token;
  }

  /** true if the token is a JWT whose 'exp' lies in the past (tokens without 'exp' never expire here) */
  static isTokenExpired(token: string): boolean {
    const payload = TokenService.tryGetJwtPayload(token);
    return !!(payload && payload.exp && TokenService.isExpired(payload.exp));
  }

  public static getTokenAndContent(
    tokenSourceUid: string,
  ): Promise<{ token: string; content: object } | null> {
    const currentToken: string | null = TokenService.getToken(tokenSourceUid);
    if (!currentToken) {
      return new Promise((res) => res(null));
    }
    return new Promise<{ token: string; content: object }>((res) => {
      return res({
        token: currentToken,
        content: this.tryGetJwtPayload(currentToken),
      });
    });
  }

  public static getTokenAndContentSync(
    tokenSourceUid: string,
  ): { token: string; content: object } | null {
    const currentToken: string | null = TokenService.getToken(tokenSourceUid);
    if (!currentToken) {
      return null;
    }
    return {
      token: currentToken,
      content: this.tryGetJwtPayload(currentToken),
    };
  }

  public static deleteToken(tokenSourceUid: string): Boolean {
    localStorage.removeItem(
      TokenService.generateLocalStorageKey(tokenSourceUid),
    );
    return true;
  }

  public static isExpired(expirationTimestamp: number): Boolean {
    return Math.floor(new Date().getTime() / 1000) >= expirationTimestamp;
  }

  public static tryGetJwtPayload(token: string): any {
    try {
      const parts = token.split(".");
      if (parts.length < 2) {
        return null;
      }
      // JWTs are base64url encoded (without padding) and the payload is UTF-8
      let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (base64.length % 4 != 0) base64 += "=";
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const decodedJson = new TextDecoder().decode(bytes);
      if (!decodedJson.startsWith("{")) {
        return null;
      }
      return JSON.parse(decodedJson);
    } catch {
      return null;
    }
  }

  public static tryGetAuthTokenInfo(
    location: Location,
    searchParams: URLSearchParams,
  ): AuthTokenInfo {
    const codeFromUrlQuery: string | null = searchParams.get("code");
    const tokenFromUrlQuery: string | null =
      searchParams.get("token") || searchParams.get("access_token");

    const stateFromUrlQuery: string | null = searchParams.get("state");
    let result: AuthTokenInfo2 = null!;
    if (codeFromUrlQuery || tokenFromUrlQuery || stateFromUrlQuery) {
      result = {
        codeFromUrlQuery: codeFromUrlQuery,
        tokenFromUrlQuery: tokenFromUrlQuery,
        stateFromUrlQuery: stateFromUrlQuery,
      };
    } else {
      result = this.tryGetGoogleAuthTokenInfo(location);
    }

    var receivedOAuthState: any = {};
    if (result.stateFromUrlQuery) {
      //var b = Buffer.from(stateFromUrlQuery, 'base64')
      //var decodedState: string = b.toString();
      var decodedState: string = "{}";
      try {
        decodedState = atob(result.stateFromUrlQuery);
      } catch (error) {}
      try {
        receivedOAuthState = JSON.parse(result.stateFromUrlQuery);
      } catch {}
      if (!receivedOAuthState?.tokenSourceUid) {
        try {
          receivedOAuthState = JSON.parse(decodedState) ?? {};
        } catch {
          receivedOAuthState = {};
        }
      }
    }
    return {
      codeFromUrlQuery: result.codeFromUrlQuery,
      tokenFromUrlQuery: result.tokenFromUrlQuery,
      stateFromUrlQuery: receivedOAuthState,
    };
  }

  public static tryGetGoogleAuthTokenInfo(location: Location): AuthTokenInfo2 {
    var fragmentString = location.hash.substring(1);

    // Parse query string to see if page request is coming from OAuth 2.0 server.
    var params: any = {};
    var regex = /([^&=]+)=([^&]*)/g,
      m;
    while ((m = regex.exec(fragmentString))) {
      params[decodeURIComponent(m[1])] = decodeURIComponent(m[2]);
    }
    return {
      codeFromUrlQuery: null,
      stateFromUrlQuery: params["state"],
      tokenFromUrlQuery: params["access_token"],
    };
  }

  public static getUiAuthenticatedInfo(): {
    primaryUiTokenSourceUid: string | null;
    isAuthenticated: Boolean;
  } {
    if (
      !PortfolioManager.GetPortfolio().authenticatedAccess
        ?.primaryUiTokenSources
    ) {
      return { primaryUiTokenSourceUid: null, isAuthenticated: true };
    }
    if (
      PortfolioManager.GetPortfolio().authenticatedAccess.primaryUiTokenSources
        .length == 0
    ) {
      return { primaryUiTokenSourceUid: null, isAuthenticated: true };
    }
    let result: {
      primaryUiTokenSourceUid: string | null;
      isAuthenticated: Boolean;
    } = {
      primaryUiTokenSourceUid:
        PortfolioManager.GetPortfolio().authenticatedAccess
          .primaryUiTokenSources[0],
      isAuthenticated: false,
    };
    PortfolioManager.GetPortfolio().authenticatedAccess.primaryUiTokenSources.forEach(
      (ts) => {
        if (TokenService.isAuthenticated(ts)) {
          result = { primaryUiTokenSourceUid: ts, isAuthenticated: true };
        }
      },
    );
    return result;
  }

  public static isUiAuthenticated(): boolean {
    if (
      !PortfolioManager.GetPortfolio().authenticatedAccess
        ?.primaryUiTokenSources
    ) {
      return true;
    }
    if (
      PortfolioManager.GetPortfolio().authenticatedAccess.primaryUiTokenSources
        .length == 0
    ) {
      return true;
    }
    let result: boolean = false;
    PortfolioManager.GetPortfolio().authenticatedAccess.primaryUiTokenSources.forEach(
      (ts) => {
        if (TokenService.isAuthenticated(ts)) {
          result = true;
        }
      },
    );
    return result;
  }

  public static isAuthenticated(tokenSourceUid: string): boolean {
    var isTokenValid = false;
    var error = "";

    if (
      tokenSourceUid &&
      tokenSourceUid != "00000000-0000-0000-0000-000000000000"
    ) {
      var token = TokenService.getToken(tokenSourceUid);

      if (!token) {
        isTokenValid = false;
        error = "Token " + tokenSourceUid + " is not available!";

        console.debug(error);

        return isTokenValid;
      }
      /*
        let payload = TokenService.tryGetJwtPayload(token);
        if (payload && payload.exp) {
            if (TokenService.isExpired(payload.exp)) {
                isTokenValid = false;
                error = 'Token ' + tokenSourceUid + ' is exired!';

                console.warn(error);

                return isTokenValid;
            }
        }*/
    }

    isTokenValid = true;

    return isTokenValid;
  }

  private static generateLocalStorageKey(tokenSourceUid: string): string {
    return (
      TokenService.applicationStateScopeDiscriminator +
      "token_" +
      tokenSourceUid.toLowerCase()
    );
  }

  public static async resolveAuthTokenInfo(
    authTokenInfo: AuthTokenInfo,
    searchParams: URLSearchParams,
    setSearchParams: (sp: URLSearchParams) => void,
  ): Promise<TokenResolveResult> {
    const result: TokenResolveResult = new TokenResolveResult();

    if (authTokenInfo.codeFromUrlQuery || authTokenInfo.tokenFromUrlQuery) {
      result.noParams = false;

      let token = authTokenInfo.tokenFromUrlQuery;
      const tokenSourceUid: string | undefined =
        authTokenInfo.stateFromUrlQuery?.tokenSourceUid;
      if (!token && tokenSourceUid) {
        token = await this.getTokenFromCode(
          authTokenInfo.codeFromUrlQuery,
          tokenSourceUid,
        );
      }
      result.wasPopup = !!authTokenInfo.stateFromUrlQuery?.popup;
      if (token && tokenSourceUid) {
        result.success = true;
        console.debug(`imported a token for source ${tokenSourceUid}`);
        TokenService.setToken(tokenSourceUid, token);
      } else {
        result.success = false;
        // never log the response itself: it contains the code / token
        console.error(
          `could not get a token from the OAuth response (token source: ${tokenSourceUid ?? "missing in state"})`,
        );
      }

      // the token must not stay in the address bar (history, bookmarks, referrer)
      searchParams.delete("state");
      searchParams.delete("code");
      searchParams.delete("token");
      searchParams.delete("access_token");
      if (window.location.hash.includes("access_token")) {
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname + window.location.search,
        );
      }

      setSearchParams(searchParams);
      return result;
    }

    result.noParams = true;
    return result;
  }
  // the runtime tags declared by the portfolio itself (before any were derived from token scopes)
  private static _DeclaredRuntimeTags = new WeakMap<object, string[]>();

  /**
   * Recomputes the runtime tags: the ones declared by the portfolio plus the ones derived from the
   * scopes of the current primary UI tokens (so signing out removes them again).
   */
  static setRuntimeTagsFromTokenScopes() {
    const portfolio = PortfolioManager.GetPortfolio();
    if (!TokenService._DeclaredRuntimeTags.has(portfolio)) {
      TokenService._DeclaredRuntimeTags.set(portfolio, [
        ...(portfolio.intialRuntimeTags || []),
      ]);
    }
    portfolio.intialRuntimeTags = [
      ...TokenService._DeclaredRuntimeTags.get(portfolio)!,
    ];
    portfolio.authenticatedAccess?.primaryUiTokenSources?.forEach((ts) => {
      const token = TokenService.getToken(ts);
      if (token) {
        TokenService.setRuntimeTagsFromTokenScopesForToken(token);
      }
    });
  }

  static setRuntimeTagsFromTokenScopesForToken(token: string) {
    // set the runtime tags from the token scope

    const runtimeTagsFromTokenScope =
      PortfolioManager.GetPortfolio().authenticatedAccess
        ?.runtimeTagsFromTokenScope;
    if (runtimeTagsFromTokenScope) {
      const tokenPayload: any = TokenService.tryGetJwtPayload(token);
      if (!tokenPayload) {
        return;
      }
      if (!tokenPayload.scope) {
        return;
      }
      const scopes: string[] = String(tokenPayload.scope).split(" ");
      if (tokenPayload && tokenPayload.scope) {
        for (let rtKey in runtimeTagsFromTokenScope) {
          const rtValue = runtimeTagsFromTokenScope[rtKey];
          if (scopes.includes(rtValue)) {
            console.debug(
              `setting runtime tag '${rtKey}' from token scope '${rtValue}'`,
            );
            if (PortfolioManager.GetPortfolio().intialRuntimeTags == null) {
              PortfolioManager.GetPortfolio().intialRuntimeTags = [];
            }
            if (
              !PortfolioManager.GetPortfolio().intialRuntimeTags?.includes(
                rtKey,
              )
            ) {
              PortfolioManager.GetPortfolio().intialRuntimeTags?.push(rtKey);
            }
          }
          // support wildcards like {Abl: "Abl:"} to set runtime tag "SomethingAbl" for scope "Abl:Something"
          if (rtValue.endsWith(":") && rtKey == rtValue.slice(0, -1)) {
            for (let scope of scopes) {
              if (scope.startsWith(rtValue)) {
                const scopeValue = scope.slice(rtValue.length);
                const runtimeTagValue = scopeValue + rtKey;
                console.debug(
                  `setting runtime tag '${rtKey}' with value '${runtimeTagValue}' from token scope '${scope}'`,
                );
                if (PortfolioManager.GetPortfolio().intialRuntimeTags == null) {
                  PortfolioManager.GetPortfolio().intialRuntimeTags = [];
                }
                if (
                  !PortfolioManager.GetPortfolio().intialRuntimeTags?.includes(
                    runtimeTagValue,
                  )
                ) {
                  PortfolioManager.GetPortfolio().intialRuntimeTags?.push(
                    runtimeTagValue,
                  );
                }
                // Also set just the scope value as runtime tag, e.g. "ABL:Something" in addition to "SomethingABL"
                // for backwards compatibility and easier usage in filters
                if (
                  !PortfolioManager.GetPortfolio().intialRuntimeTags?.includes(
                    scope,
                  )
                ) {
                  PortfolioManager.GetPortfolio().intialRuntimeTags?.push(
                    scope,
                  );
                }
              }
            }
          }
        }
      }
    }
  }

  static async getTokenFromCode(
    codeFromUrlQuery: string | null,
    tokenSourceUid: string,
  ): Promise<string | null> {
    if (!codeFromUrlQuery) {
      return null;
    }
    const tokenConfig: AuthTokenConfig | null =
      PortfolioManager.tryGetAuthTokenConfig(tokenSourceUid);
    if (!tokenConfig) {
      return null;
    }
    if (!tokenConfig.retrieveEndpointUrl) {
      console.error(
        `token source ${tokenSourceUid} has no retrieveEndpointUrl`,
      );
      return null;
    }
    const query = new URLSearchParams({ code: codeFromUrlQuery });
    if (tokenConfig.additionalAuthArgs) {
      for (const [key, value] of Object.entries(
        tokenConfig.additionalAuthArgs!,
      )) {
        query.set(key, String(value));
      }
    }
    if (tokenConfig.clientId) query.set("client_id", tokenConfig.clientId);
    const separator = tokenConfig.retrieveEndpointUrl.includes("?") ? "&" : "?";
    try {
      const response = await fetch(
        tokenConfig.retrieveEndpointUrl + separator + query.toString(),
        {
          method: "GET",
          credentials: "include",
          mode: "cors",
        },
      );
      if (!response.ok) {
        console.error(
          `token retrieval failed: ${response.status} ${response.statusText}`,
        );
        return null;
      }
      const tokenInfo: any = await response.json();
      return tokenInfo?.access_token || null;
    } catch (error) {
      console.error("token retrieval failed", error);
      return null;
    }
  }

  static performEmbeddedOauthLogin(
    tokenConfig: AuthTokenConfig,
    redirectUri: string,
    tokenSourceUid: string,
    portfolio: string | null,
  ) {
    var oauth2Endpoint = tokenConfig.authEndpointUrl;

    // Create element to open OAuth 2.0 endpoint in new window.
    var form = document.createElement("form");
    form.setAttribute("method", "GET"); // Send as a GET request.
    form.setAttribute("action", oauth2Endpoint!);

    // Parameters to pass to OAuth 2.0 endpoint.
    var params: any = TokenService.buildParams(
      tokenConfig,
      redirectUri,
      tokenSourceUid,
      portfolio,
      false,
    );

    // Add form parameters as hidden input values.
    for (var p in params) {
      var input = document.createElement("input");
      input.setAttribute("type", "hidden");
      input.setAttribute("name", p);
      input.setAttribute("value", params[p]);
      form.appendChild(input);
    }

    // Add form to page and submit it to open the OAuth 2.0 endpoint.
    document.body.appendChild(form);
    form.submit();
  }

  private static buildParams(
    tokenConfig: AuthTokenConfig,
    redirectUri: string,
    tokenSourceUid: string,
    portfolio: string | null,
    popup: boolean = false,
  ) {
    // OAuth scopes are separated by spaces
    const scopes: string[] = [];
    if (tokenConfig.claims) {
      for (const [key, value] of Object.entries(tokenConfig.claims)) {
        scopes.push(key == "_" ? `${value}` : `${key}:${value}`);
      }
    }
    const scope: string = scopes.join(" ");

    var params: any = {
      client_id: tokenConfig.clientId,
      redirect_uri: redirectUri,
      scope: scope,
      response_type: "token",
      state: btoa(
        JSON.stringify({
          tokenSourceUid: tokenSourceUid,
          portfolio: portfolio,
          popup: popup,
        }),
      ),
    };

    if (tokenConfig.additionalAuthArgs) {
      for (const [key, value] of Object.entries(
        tokenConfig.additionalAuthArgs,
      )) {
        params[key] = value;
      }
    }
    return params;
  }
}
