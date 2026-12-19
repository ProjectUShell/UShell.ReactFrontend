import React, { useEffect, useState } from "react";
import { AuthTokenConfig } from "ushell-portfoliodescription";
import { useNavigate } from "react-router-dom";
import { TokenService } from "../TokenService";

const PopupLogin: React.FC<{
  tokenConfig: AuthTokenConfig;
  tokenSourceUid: string;
  redirectUri: string;
  portfolio: string | null;
}> = ({ tokenSourceUid, redirectUri, tokenConfig, portfolio }) => {
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  const oauthUrl: string | null = TokenService.buildOAuthUrl(
    tokenConfig,
    redirectUri,
    tokenSourceUid,
    portfolio,
    true,
  );

  // open the popup once and wait until the shell inside it has stored the token
  useEffect(() => {
    if (!oauthUrl) return;
    const popup = window.open(
      oauthUrl,
      "popup",
      "popup=true,height=320,scrollbars=1",
    );
    popup?.resizeTo(window.innerWidth - 20, window.innerHeight - 20);
    popup?.moveTo(window.screenX + 20, window.screenY + 20);

    const interval = setInterval(() => {
      if (TokenService.getToken(tokenSourceUid)) {
        clearInterval(interval);
        setDone(true);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [oauthUrl, tokenSourceUid]);

  useEffect(() => {
    if (!done) return;
    navigate(portfolio ? "/?portfolio=" + encodeURIComponent(portfolio) : "/");
  }, [done, portfolio, navigate]);

  if (!oauthUrl) {
    return <div>No authentication endpoint configured.</div>;
  }
  return <div>{done ? "redirecting..." : "Logging in..."}</div>;
};

export default PopupLogin;
