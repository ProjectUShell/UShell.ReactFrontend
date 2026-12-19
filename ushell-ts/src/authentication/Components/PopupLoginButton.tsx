import React, { useState } from "react";
import { AuthTokenConfig } from "ushell-portfoliodescription";
import LoginButton from "./LoginButton";
import PopupLogin from "./PopupLogin";

const PopupLoginButton: React.FC<{
  tokenConfig: AuthTokenConfig;
  tokenSourceUid: string;
  redirectUri: string;
  portfolio: string | null;
}> = ({ tokenSourceUid, redirectUri, tokenConfig, portfolio }) => {
  const [showPopup, setShowPopup] = useState(false);

  if (showPopup) {
    return (
      <PopupLogin
        tokenConfig={tokenConfig}
        redirectUri={redirectUri}
        tokenSourceUid={tokenSourceUid}
        portfolio={portfolio}
      ></PopupLogin>
    );
  }

  return (
    <LoginButton
      onClick={() => setShowPopup(true)}
      text={`Login with ${tokenConfig.localLogonNameInputLabel}`}
    ></LoginButton>
  );
};

export default PopupLoginButton;
