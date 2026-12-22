import React, { useEffect } from "react";
import { Card } from "ushell-common-components";

import { PortfolioManager } from "../../portfolio-handling/PortfolioManager";
import { registerInlineSignIn } from "../signIn";
import SignInPanel from "./SignInPanel";

/**
 * Shown instead of a page that needs a signed-in user (and for the route '/login'): the sign-in
 * right on the page. When the token has arrived, the shell shows the page (see App).
 */
const LogonPage: React.FC<{
  /** @deprecated not used: all primary UI token sources of the portfolio are offered */
  tokenSourceUid?: string;
  portfolio: string | null;
}> = ({ portfolio }) => {
  // the "Sign in" of the user menu need not open a second sign-in
  useEffect(() => registerInlineSignIn(), []);
  const title: string | undefined =
    PortfolioManager.GetPortfolio()?.applicationTitle;

  return (
    <div className="flex-1 flex items-start justify-center p-4 sm:pt-12 overflow-auto">
      <Card
        className="w-[min(36rem,100%)]"
        variant="elevated"
        title="Sign in"
        description={
          title ? `Sign in to continue to ${title}.` : "Sign in to continue."
        }
      >
        <SignInPanel portfolio={portfolio} />
      </Card>
    </div>
  );
};
export default LogonPage;
