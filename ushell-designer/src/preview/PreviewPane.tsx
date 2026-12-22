import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Icon,
  IconButton,
  Popover,
  TextInput,
  FormField,
  Button,
} from "ushell-common-components";
import { DesignerDraft } from "./draft";

export const DRAFT_MESSAGE = "ushell-designer-draft";
export const READY_MESSAGE = "ushell-preview-ready";
export const SCHEMA_MESSAGE = "ushell-preview-schema";
export const SHOW_MESSAGE = "ushell-designer-show";
export const SIGN_IN_MESSAGE = "ushell-preview-sign-in";

/** a token source the server adds to the portfolio (see DesignerPreview.ts of ushell-ts) */
export interface ServedTokenSource {
  uid: string;
  label: string | null;
  issueMode: string | null;
  authEndpointUrl: string | null;
  primaryUi: boolean;
}

/** what the shell sends about the entities of a data store (see DesignerPreview.ts of ushell-ts) */
export interface PreviewSchema {
  datastoreKey: string;
  schema: unknown;
}
const shellUrlKey = "ushell-designer-shell-url";
export const defaultShellUrl = "http://localhost:3000/";

/** the address of the preview: the shell with ?designerPreview (and the portfolio name) */
export function previewAddress(
  shellUrl: string,
  portfolioPath: string | null,
): string {
  const url = new URL(shellUrl, window.location.href);
  url.searchParams.set("designerPreview", "");
  if (portfolioPath)
    url.searchParams.set("portfolio", portfolioPath.replace(/\.json$/i, ""));
  return url.href
    .replace("designerPreview=&", "designerPreview&")
    .replace(/designerPreview=$/, "designerPreview");
}

/**
 * The shell in a frame showing the draft. The shell asks for it (ready message) after loading;
 * changes go to it after a short pause. Only messages of the frame's own origin count.
 */
const PreviewPane: React.FC<{
  draft: DesignerDraft | null;
  portfolioPath: string | null;
  note?: React.ReactNode;
  problem?: string | null;
  /** the shell loaded a data store */
  onSchema?: (schema: PreviewSchema) => void;
  /** the shell got the delivered portfolio: the token sources the server adds */
  onServedTokenSources?: (tokenSources: ServedTokenSource[]) => void;
  /** a workspace to show; a new object shows it again */
  show?: { workspaceKey: string } | null;
}> = ({
  draft,
  portfolioPath,
  note,
  problem,
  onSchema,
  onServedTokenSources,
  show,
}) => {
  const [shellUrl, setShellUrl] = useState<string>(
    () => localStorage.getItem(shellUrlKey) || defaultShellUrl,
  );
  const [address, setAddress] = useState<string>(shellUrl);
  const [generation, setGeneration] = useState(0);
  const [ready, setReady] = useState(false);
  const [silent, setSilent] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef<DesignerDraft | null>(draft);
  latest.current = draft;
  const schemaHandler = useRef(onSchema);
  schemaHandler.current = onSchema;
  const signInHandler = useRef(onServedTokenSources);
  signInHandler.current = onServedTokenSources;

  let origin: string = "";
  try {
    origin = new URL(shellUrl, window.location.href).origin;
  } catch {
    origin = "";
  }
  const src: string | null = origin
    ? previewAddress(shellUrl, portfolioPath)
    : null;

  const send = (d: DesignerDraft | null) => {
    if (d && frame.current?.contentWindow && origin)
      frame.current.contentWindow.postMessage(
        { type: DRAFT_MESSAGE, draft: d },
        origin,
      );
  };

  // a new frame: wait for the shell
  useEffect(() => {
    setReady(false);
    setSilent(false);
    const timer = setTimeout(() => setSilent(true), 10000);
    const receive = (e: MessageEvent) => {
      if (
        e.source !== frame.current?.contentWindow ||
        e.origin !== origin ||
        e.data?.type !== READY_MESSAGE
      ) {
        if (e.source === frame.current?.contentWindow && e.origin === origin) {
          if (e.data?.type === SCHEMA_MESSAGE)
            schemaHandler.current?.(e.data as PreviewSchema);
          if (
            e.data?.type === SIGN_IN_MESSAGE &&
            Array.isArray(e.data.tokenSources)
          )
            signInHandler.current?.(e.data.tokenSources);
        }
        return;
      }
      clearTimeout(timer);
      setSilent(false);
      setReady(true);
      send(latest.current);
    };
    window.addEventListener("message", receive);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, generation]);

  useEffect(() => {
    if (ready && show && frame.current?.contentWindow && origin)
      frame.current.contentWindow.postMessage(
        { type: SHOW_MESSAGE, path: show.workspaceKey },
        origin,
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, ready]);

  // changes after a pause, so typing does not restart the shell on every key
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => send(draft), 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, ready]);

  return (
    <section
      aria-label="Preview"
      className="flex h-full min-h-0 flex-col border-s border-border bg-canvas"
    >
      <div className="flex items-center gap-1 border-b border-border bg-surface px-2 py-1">
        <span className="me-auto truncate text-sm font-semibold">
          Preview{portfolioPath ? `: ${portfolioPath}` : ""}
        </span>
        <Popover
          placement="bottom-end"
          content={(close) => (
            <form
              aria-label="Address of the shell"
              className="flex w-80 flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                localStorage.setItem(shellUrlKey, address);
                setShellUrl(address);
                close();
              }}
            >
              <FormField
                label="Address of the shell"
                description="Its dev server allows the designer (see the README)."
              >
                <TextInput
                  value={address}
                  onChange={setAddress}
                  inputClassName="font-mono"
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button
                  size="small"
                  variant="subtle"
                  onClick={() => setAddress(defaultShellUrl)}
                >
                  Default
                </Button>
                <Button size="small" variant="primary" type="submit">
                  Use
                </Button>
              </div>
            </form>
          )}
        >
          <IconButton
            label="Address of the shell"
            icon={<Icon name="settings" />}
          />
        </Popover>
        <IconButton
          label="Restart the preview"
          icon={<Icon name="refresh-cw" />}
          onClick={() => setGeneration((g) => g + 1)}
        />
      </div>
      {note && (
        <div className="border-b border-border bg-surface px-3 py-1.5 text-xs text-fg-muted">
          {note}
        </div>
      )}
      {problem && (
        <div className="p-2">
          <Alert level="warning">{problem}</Alert>
        </div>
      )}
      {silent && (
        <div className="p-2">
          <Alert level="warning" title="The shell does not answer">
            Start it with npm start in UShell.ReactFrontend/ushell-ts (address{" "}
            {shellUrl}). Its dev server allows this designer as preview.
          </Alert>
        </div>
      )}
      {src && (
        <iframe
          key={`${src}#${generation}`}
          ref={frame}
          title="Preview of the shell"
          src={src}
          className="min-h-0 w-full flex-1 border-0 bg-canvas"
        />
      )}
    </section>
  );
};

export default PreviewPane;
