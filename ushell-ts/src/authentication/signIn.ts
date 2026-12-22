import { AuthTokenConfig } from "ushell-portfoliodescription";
import { PortfolioManager } from "../portfolio-handling/PortfolioManager";
import { TokenService } from "./TokenService";

/** a way to sign in: a token source of the primary UI logon with its configuration */
export interface SignInOption {
  tokenSourceUid: string;
  tokenConfig: AuthTokenConfig;
  label: string;
  iconUrl: string | null;
  /** the sign-in page of the source cannot be shown in a frame: it opens in a popup window */
  popup: boolean;
}

/** the ways to sign in the portfolio offers (primary UI token sources that have a configuration) */
export function signInOptions(): SignInOption[] {
  const sources: string[] =
    PortfolioManager.GetPortfolio()?.authenticatedAccess
      ?.primaryUiTokenSources ?? [];
  const result: SignInOption[] = [];
  for (const tokenSourceUid of sources) {
    const tokenConfig = PortfolioManager.tryGetAuthTokenConfig(tokenSourceUid);
    if (!tokenConfig) continue;
    // 'displayLabel' / 'displayIconUrl' are delivered by the server, but not (yet) part of the type
    const anyConfig: any = tokenConfig;
    result.push({
      tokenSourceUid,
      tokenConfig,
      label:
        anyConfig.displayLabel ||
        (tokenConfig.localLogonNameInputLabel
          ? `Sign in with ${tokenConfig.localLogonNameInputLabel.toLowerCase()}`
          : "Sign in"),
      iconUrl: anyConfig.displayIconUrl || null,
      popup: !!tokenConfig.authEndpointRejectsIframe,
    });
  }
  return result;
}

/** true as soon as one of the options has a (not expired) token */
export function hasSignedIn(options: SignInOption[]): boolean {
  return options.some((o) => !!TokenService.getToken(o.tokenSourceUid));
}

type SignInRequestListener = () => void;
const requestListeners = new Set<SignInRequestListener>();
let inlineSignInPages = 0;

/**
 * Asks the shell to let the user sign in (the "Sign in" of the user menu). False if nobody
 * listens; true without doing anything if the page already shows a sign-in.
 */
export function requestSignIn(): boolean {
  if (inlineSignInPages > 0) return true;
  if (requestListeners.size == 0) return false;
  requestListeners.forEach((l) => l());
  return true;
}

/** the shell listens for sign-in requests; returns the function that ends listening */
export function onSignInRequest(listener: SignInRequestListener): () => void {
  requestListeners.add(listener);
  return () => {
    requestListeners.delete(listener);
  };
}

/** a page that shows a sign-in itself (then the user menu need not open another one) */
export function registerInlineSignIn(): () => void {
  inlineSignInPages++;
  return () => {
    inlineSignInPages--;
  };
}
