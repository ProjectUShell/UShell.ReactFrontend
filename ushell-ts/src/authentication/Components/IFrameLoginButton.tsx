import React, { useState } from "react";
import { AuthTokenConfig } from "ushell-portfoliodescription";
import LoginButton from "./LoginButton";
import IFrameLogin from "./IFrameLogin";

const IFrameLoginButton: React.FC<{
  tokenConfig: AuthTokenConfig;
  tokenSourceUid: string;
  redirectUri: string;
  portfolio: string | null;
}> = ({ tokenSourceUid, redirectUri, tokenConfig, portfolio }) => {
  const [showIFrame, setShowIFrame] = useState(false);

  return (
    <>
      {showIFrame && (
        <IFrameLogin
          tokenConfig={tokenConfig}
          redirectUri={redirectUri}
          tokenSourceUid={tokenSourceUid}
          onClose={() => setShowIFrame(false)}
          portfolio={portfolio}
        ></IFrameLogin>
      )}
      <LoginButton
        onClick={() => setShowIFrame(true)}
        text={`Login with ${tokenConfig.localLogonNameInputLabel}`}
      ></LoginButton>
    </>
  );
};

export default IFrameLoginButton;
