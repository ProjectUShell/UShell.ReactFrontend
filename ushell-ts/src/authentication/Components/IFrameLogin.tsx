import React, { useEffect } from "react";
import { AuthTokenConfig } from "ushell-portfoliodescription";
import { useNavigate } from "react-router-dom";
import { TokenService } from "../TokenService";

const IFrameLogin: React.FC<{
  tokenConfig: AuthTokenConfig;
  tokenSourceUid: string;
  redirectUri: string;
  onClose: () => void;
  portfolio: string | null;
}> = ({ tokenSourceUid, redirectUri, tokenConfig, onClose, portfolio }) => {
  const navigate = useNavigate();
  const oauthUrl: string | null = TokenService.buildOAuthUrl(
    tokenConfig,
    redirectUri,
    tokenSourceUid,
    portfolio,
    false,
  );

  // the shell inside the iframe stores the token; as soon as it is there, continue in this window
  useEffect(() => {
    const interval = setInterval(() => {
      if (TokenService.getToken(tokenSourceUid)) {
        clearInterval(interval);
        navigate(
          portfolio ? "/?portfolio=" + encodeURIComponent(portfolio) : "/",
        );
      }
    }, 500);
    return () => clearInterval(interval);
  }, [tokenSourceUid, portfolio, navigate]);

  if (!oauthUrl) {
    return <div>No authentication endpoint configured.</div>;
  }

  return (
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1/2">
      <div className="bg-backgroundthree dark:bg-backgroundthreedark p-4 rounded-md ">
        <iframe
          className="w-full h-[calc(100vh-12rem)]"
          src={oauthUrl}
          title="Sign in"
        ></iframe>
        <div className="flex justify-end">
          <button
            className=" mt-2 rounded-md p-1 bg-backgroundtwo dark:bg-backgroundtwodark hover:bg-backgroundone dark:hover:bg-backgroundonedark"
            onClick={() => onClose()}
          >
            close
          </button>
        </div>
      </div>
    </div>
  );
};

export default IFrameLogin;
