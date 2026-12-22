import React, { useEffect, useRef, useState } from "react";
import { Button, Icon } from "ushell-common-components";
import { TokenService } from "../TokenService";
import { getRedirectUri } from "../../basePath";
import { hasSignedIn, SignInOption, signInOptions } from "../signIn";

export interface SignInPanelProps {
  portfolio: string | null;
  /** called once when a token has arrived */
  onSignedIn?: () => void;
  /** the option whose popup window was already opened (by the click that opened the panel) */
  popupStartedFor?: string;
  /** height of the frame with the sign-in page of the server */
  frameHeight?: string;
}

/** opens the sign-in page of a source that cannot be framed in a popup window */
export function startPopupSignIn(
  option: SignInOption,
  portfolio: string | null,
): void {
  TokenService.performPopupOAuthLogin(
    option.tokenSourceUid,
    getRedirectUri(),
    () => {},
    portfolio,
  );
}

const OptionIcon: React.FC<{ option: SignInOption }> = ({ option }) =>
  option.iconUrl ? (
    <img src={option.iconUrl} alt="" className="w-4 h-4 object-contain" />
  ) : (
    <Icon name="log-in" size="small" />
  );

/**
 * Sign-in of the shell: with one way to sign in its page right away, with several a choice first.
 * The page of the server is shown in a frame (or a popup window if it refuses frames); the shell
 * inside stores the token, the panel notices it and calls onSignedIn.
 */
const SignInPanel: React.FC<SignInPanelProps> = ({
  portfolio,
  onSignedIn,
  popupStartedFor,
  frameHeight = "min(32rem, calc(100vh - 14rem))",
}) => {
  const [options] = useState<SignInOption[]>(() => signInOptions());
  const [chosenUid, setChosenUid] = useState<string | null>(
    popupStartedFor ?? (options.length == 1 ? options[0].tokenSourceUid : null),
  );
  const [popupOpened, setPopupOpened] = useState<boolean>(!!popupStartedFor);

  // the token is written by the shell in the frame or popup: storage event, else polling
  const done = useRef(false);
  const onSignedInRef = useRef(onSignedIn);
  onSignedInRef.current = onSignedIn;
  useEffect(() => {
    const check = () => {
      if (done.current || !hasSignedIn(options)) return;
      done.current = true;
      onSignedInRef.current?.();
    };
    const interval = setInterval(check, 500);
    window.addEventListener("storage", check);
    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", check);
    };
  }, [options]);

  if (options.length == 0) {
    return (
      <p className="text-sm text-fg-muted">
        No way to sign in is configured for this application.
      </p>
    );
  }

  const chosen: SignInOption | undefined = options.find(
    (o) => o.tokenSourceUid == chosenUid,
  );

  const back =
    options.length > 1 && chosen ? (
      <div>
        <Button
          variant="subtle"
          size="small"
          icon={<Icon name="arrow-left" size="small" />}
          onClick={() => {
            setChosenUid(null);
            setPopupOpened(false);
          }}
        >
          Other ways to sign in
        </Button>
      </div>
    ) : null;

  if (!chosen) {
    return (
      <div
        className="flex flex-col gap-2"
        role="group"
        aria-label="Ways to sign in"
      >
        {options.map((o) => (
          <Button
            key={o.tokenSourceUid}
            variant="secondary"
            fullWidth
            icon={<OptionIcon option={o} />}
            onClick={() => {
              if (o.popup) {
                startPopupSignIn(o, portfolio);
                setPopupOpened(true);
              }
              setChosenUid(o.tokenSourceUid);
            }}
          >
            {o.label}
          </Button>
        ))}
      </div>
    );
  }

  if (chosen.popup) {
    return (
      <div className="flex flex-col gap-3">
        {back}
        <p className="text-sm text-fg-muted">
          {popupOpened
            ? "Sign in in the window that has opened. This page continues by itself afterwards."
            : `${chosen.label} opens a window of its own.`}
        </p>
        <div>
          <Button
            variant={popupOpened ? "secondary" : "primary"}
            icon={<OptionIcon option={chosen} />}
            onClick={() => {
              startPopupSignIn(chosen, portfolio);
              setPopupOpened(true);
            }}
          >
            {popupOpened ? "Open the window again" : chosen.label}
          </Button>
        </div>
      </div>
    );
  }

  const url: string | null = TokenService.buildOAuthUrl(
    chosen.tokenConfig,
    getRedirectUri(),
    chosen.tokenSourceUid,
    portfolio,
    false,
  );
  return (
    <div className="flex flex-col gap-2">
      {back}
      {url ? (
        <iframe
          src={url}
          title={chosen.label}
          className="w-full rounded-md border border-border bg-white"
          style={{ height: frameHeight }}
        ></iframe>
      ) : (
        <p className="text-sm text-fg-muted">
          The sign-in page of this source is not configured.
        </p>
      )}
    </div>
  );
};

export default SignInPanel;
