import {
  ModuleDescription,
  PortfolioDescription,
} from "ushell-portfoliodescription";
import { UShellCiDescription } from "ushell-common-components";

/*
 * Preview mode for the U-Shell designer (UShell.ReactFrontend/ushell-designer).
 *
 * The designer shows the shell in a frame ('?designerPreview') and sends the draft it edits by
 * message. The shell then uses the draft instead of loading portfolio, modules or CI description;
 * everything the draft does not contain is loaded as usual (data, module bundles, other modules).
 *
 * Only active when ALL of these hold:
 *   - the page runs in a frame and its address has the parameter 'designerPreview'
 *   - the page names the designer in <meta name="designerOrigins" content="<origin> <origin>">
 *     (the dev server of the shell adds http://localhost:3020; a hosting adds nothing by default)
 *   - the message comes from the parent window with one of these origins
 * Without that a foreign page could make the shell show a portfolio of its choice.
 *
 * Messages:
 *   shell -> designer   { type: 'ushell-preview-ready' }      the shell listens now
 *   designer -> shell   { type: 'ushell-designer-draft', draft: DesignerDraft }
 *   shell -> designer   { type: 'ushell-preview-schema', datastoreKey, schema }
 *                       the entities of a data store, after it was loaded (the designer cannot load
 *                       them itself: the stores need the sign-in of the shell)
 *   designer -> shell   { type: 'ushell-designer-show', path: '<workspaceKey>' }   show a workspace
 */

export interface DesignerDraft {
  portfolio: PortfolioDescription;
  /** module descriptions by their entry in portfolio.moduleDescriptionUrls */
  modules?: { [moduleDescriptionUrl: string]: ModuleDescription };
  /** the CI description; undefined: load it as usual, null: none */
  ci?: UShellCiDescription | null;
}

export const DRAFT_MESSAGE = "ushell-designer-draft";
export const READY_MESSAGE = "ushell-preview-ready";
export const SCHEMA_MESSAGE = "ushell-preview-schema";
export const SHOW_MESSAGE = "ushell-designer-show";
export const SIGN_IN_MESSAGE = "ushell-preview-sign-in";

/** origins of designers the page allows */
export function designerPreviewOrigins(doc: Document = document): string[] {
  const meta = doc.querySelector<HTMLMetaElement>(
    'meta[name="designerOrigins"]',
  );
  return (meta?.content ?? "")
    .split(/[\s,]+/)
    .map((o) => o.trim())
    .filter((o) => /^https?:\/\/[^/]+$/.test(o));
}

/** true when this page is the preview of an allowed designer */
export function isDesignerPreview(win: Window = window): boolean {
  return (
    win.parent !== win &&
    new URLSearchParams(win.location.search).has("designerPreview") &&
    designerPreviewOrigins(win.document).length > 0
  );
}

/**
 * Receives drafts from the designer; tells it that the shell listens now.
 * @returns stops listening
 */
export function listenForDrafts(
  onDraft: (draft: DesignerDraft) => void,
  win: Window = window,
  onShow?: (path: string) => void,
): () => void {
  const origins: string[] = designerPreviewOrigins(win.document);
  const receive = (e: MessageEvent) => {
    if (e.source !== win.parent || !origins.includes(e.origin)) return;
    const data: any = e.data;
    if (data?.type === SHOW_MESSAGE) {
      // only a workspace key or a path of this page, never another address
      if (
        onShow &&
        typeof data.path == "string" &&
        /^[\w.\-/]+$/.test(data.path) &&
        !data.path.includes("//")
      )
        onShow(data.path.replace(/^\/+/, ""));
      return;
    }
    if (
      data?.type !== DRAFT_MESSAGE ||
      typeof data.draft?.portfolio !== "object"
    )
      return;
    onDraft(data.draft as DesignerDraft);
  };
  win.addEventListener("message", receive);
  // only the parent with an allowed origin receives it
  origins.forEach((origin) =>
    win.parent.postMessage({ type: READY_MESSAGE }, origin),
  );
  return () => win.removeEventListener("message", receive);
}

/**
 * Tells the designer which entities a data store has (only in the preview). By the key of the
 * store: the shell joins all modules into one, the designer finds the stores of a module by key.
 * Plain data: the schema is sent as JSON.
 */
export function sendSchemaToDesigner(
  datastoreKey: string,
  schema: unknown,
  win: Window = window,
): void {
  if (!isDesignerPreview(win)) return;
  const message = {
    type: SCHEMA_MESSAGE,
    datastoreKey,
    schema: JSON.parse(JSON.stringify(schema ?? null)),
  };
  designerPreviewOrigins(win.document).forEach((origin) =>
    win.parent.postMessage(message, origin),
  );
}

/** what the designer learns about a token source the server adds (never its secrets) */
export interface ServedTokenSource {
  uid: string;
  label: string | null;
  issueMode: string | null;
  authEndpointUrl: string | null;
  primaryUi: boolean;
}

/** the token sources of the delivered portfolio, without secrets (keys, client secret) */
export function servedTokenSources(
  served: PortfolioDescription | null,
): ServedTokenSource[] {
  const configs: { [uid: string]: any } =
    (served as any)?.authTokenConfigs ?? {};
  const primary: string[] =
    served?.authenticatedAccess?.primaryUiTokenSources ?? [];
  return Object.entries(configs).map(([uid, c]) => ({
    uid,
    label: c?.displayLabel ?? null,
    issueMode: c?.issueMode ?? null,
    authEndpointUrl: c?.authEndpointUrl ?? null,
    primaryUi: primary.includes(uid),
  }));
}

/** the preview tells the designer which token sources the server adds to the portfolio */
export function sendServedSignInToDesigner(
  served: PortfolioDescription | null,
  win: Window = window,
): void {
  if (!isDesignerPreview(win)) return;
  const message = {
    type: SIGN_IN_MESSAGE,
    tokenSources: servedTokenSources(served),
  };
  designerPreviewOrigins(win.document).forEach((origin) =>
    win.parent.postMessage(message, origin),
  );
}

/**
 * The draft is the portfolio FILE; the server delivers it changed: it adds properties (for example
 * the token source of its own sign-in) and names modules by their file ('depot' becomes
 * 'depot/module.json'). So the draft goes over the delivered portfolio (served, null when the
 * server does not know it yet): its properties win, the others stay, and module entries take the
 * delivered form - or '<name>/module.json' for a plain name the server does not deliver yet.
 */
export function overServed(
  draft: DesignerDraft,
  served: PortfolioDescription | null,
): DesignerDraft {
  const servedUrls: string[] = served?.moduleDescriptionUrls ?? [];
  const map = (url: string): string =>
    servedUrls.includes(url)
      ? url
      : servedUrls.includes(`${url}/module.json`) ||
          (/^[\w.-]+$/.test(url) && !url.toLowerCase().endsWith(".json"))
        ? `${url}/module.json`
        : url;
  const modules: { [url: string]: ModuleDescription } = {};
  Object.entries(draft.modules ?? {}).forEach(
    ([url, module]) => (modules[map(url)] = module),
  );
  return {
    ...draft,
    portfolio: {
      ...(served ?? {}),
      ...draft.portfolio,
      moduleDescriptionUrls: (draft.portfolio.moduleDescriptionUrls ?? []).map(
        map,
      ),
    } as PortfolioDescription,
    modules,
  };
}

/**
 * The preview shows the product as the draft describes it: the user's own look, color, density
 * and template choice of the real shell (same local storage) must not cover it.
 */
export function ciForPreview(
  ci: UShellCiDescription | null,
): UShellCiDescription {
  return {
    ...(ci ?? {}),
    allowUserCustomizing: false,
    allowTemplateChange: false,
  };
}
