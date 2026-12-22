import React from "react";
import { Dialog } from "ushell-common-components";
import SignInPanel from "./SignInPanel";

/** the sign-in of the user menu: the sign-in panel in a dialog above the page */
const SignInDialog: React.FC<{
  open: boolean;
  portfolio: string | null;
  /** the popup window of this option was already opened by the click on "Sign in" */
  popupStartedFor?: string;
  onClose: () => void;
  onSignedIn: () => void;
}> = ({ open, portfolio, popupStartedFor, onClose, onSignedIn }) => (
  <Dialog
    open={open}
    onClose={onClose}
    title="Sign in"
    size="medium"
    closeOnBackdrop={false}
  >
    {open && (
      <SignInPanel
        portfolio={portfolio}
        popupStartedFor={popupStartedFor}
        onSignedIn={onSignedIn}
      />
    )}
  </Dialog>
);

export default SignInDialog;
