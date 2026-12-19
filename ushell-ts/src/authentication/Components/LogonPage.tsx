import React from "react";

import { PortfolioManager } from "../../portfolio-handling/PortfolioManager";
import PopupLoginButton from "./PopupLoginButton";
import IFrameLoginButton from "./IFrameLoginButton";
import { getRedirectUri } from "../../basePath";

const LogonPage: React.FC<{
  tokenSourceUid: string;
  portfolio: string | null;
}> = ({ portfolio }) => {
  const redirectUri: string = getRedirectUri();
  const tokenSources: string[] =
    PortfolioManager.GetPortfolio().authenticatedAccess
      ?.primaryUiTokenSources ?? [];

  return (
    <div className="m-auto bg-bg8 dark:bg-bg8dark p-8 rounded-lg flex flex-col gap-2">
      {tokenSources.length == 0 && <div>No sign-in is configured.</div>}
      {tokenSources.map((ts) => {
        const tokenConfig = PortfolioManager.tryGetAuthTokenConfig(ts);
        if (!tokenConfig) {
          return <div key={ts}>No token configuration for source {ts}.</div>;
        }
        return tokenConfig.authEndpointRejectsIframe ? (
          <PopupLoginButton
            key={ts}
            tokenConfig={tokenConfig}
            tokenSourceUid={ts}
            redirectUri={redirectUri}
            portfolio={portfolio}
          ></PopupLoginButton>
        ) : (
          <IFrameLoginButton
            key={ts}
            tokenConfig={tokenConfig}
            tokenSourceUid={ts}
            redirectUri={redirectUri}
            portfolio={portfolio}
          ></IFrameLoginButton>
        );
      })}
    </div>
  );
};
export default LogonPage;
