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
): () => void {
  const origins: string[] = designerPreviewOrigins(win.document);
  const receive = (e: MessageEvent) => {
    if (e.source !== win.parent || !origins.includes(e.origin)) return;
    const data: any = e.data;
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
