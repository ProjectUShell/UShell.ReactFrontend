import {
  ModuleDescription,
  PortfolioDescription,
} from "ushell-portfoliodescription";
import { UShellCiDescription } from "ushell-common-components";
import {
  DesignerDraft,
  overServed,
  sendServedSignInToDesigner,
} from "./DesignerPreview";

export interface LoadedPortfolio {
  portfolio: PortfolioDescription;
  module: ModuleDescription;
}

/** property set on usecases and services: folder of the module.json that declared them */
export const MODULE_BASE_URL_PROPERTY = "moduleFinalPathWithoutFilename";

const JSON_REQUEST: RequestInit = {
  method: "GET",
  headers: { Accept: "application/json" },
};

export class PortfolioLoader {
  private static _PortfolioUrl: string | null = null;

  public static GetPortfolioUrl(): string | null {
    return this._PortfolioUrl;
  }

  /**
   * Loads the portfolio ('default.portfolio' without name) and merges all its module descriptions.
   * draft (designer preview): portfolio and modules of the draft instead of loading them.
   */
  static async loadModuleDescription(
    portfolioLocation: string,
    portfolioName: string | null,
    draft?: DesignerDraft | null,
  ): Promise<LoadedPortfolio> {
    // '?portfolio=sales.portfolio.json' (the file of the index) means 'sales.portfolio' as well
    const name = (portfolioName || "default.portfolio").replace(/\.json$/i, "");
    this._PortfolioUrl = name;

    const loadServed = async (): Promise<PortfolioDescription> => {
      const raw: any = await fetchJson(
        this.combineUrl(portfolioLocation, name) + ".json",
      );
      return raw.portfolioDescriptionJson
        ? JSON.parse(raw.portfolioDescriptionJson)
        : raw;
    };
    let portfolio: PortfolioDescription;
    if (draft) {
      // a new portfolio is not delivered yet
      const served = await loadServed().catch(() => null);
      sendServedSignInToDesigner(served);
      draft = overServed(draft, served);
      portfolio = draft.portfolio;
    } else {
      portfolio = await loadServed();
    }

    const module = await PortfolioLoader.fillModuleDescriptions(
      portfolio,
      portfolioLocation,
      draft?.modules,
    );
    return { portfolio, module };
  }

  /**
   * Loads all module descriptions of the portfolio (in parallel) and merges them in the declared
   * order into one ModuleDescription.
   */
  static async fillModuleDescriptions(
    portfolio: PortfolioDescription,
    portfolioLocation: string,
    /** module descriptions that are not loaded (designer preview), by their entry */
    given?: { [moduleDescriptionUrl: string]: ModuleDescription },
  ): Promise<ModuleDescription> {
    const urls: string[] = portfolio.moduleDescriptionUrls || [];
    const finalPaths = urls.map((url) =>
      PortfolioLoader.isPathAbsolute(url)
        ? url
        : this.getFullModuleUrl(portfolioLocation, url),
    );
    const moduleDescriptions: ModuleDescription[] = await Promise.all(
      finalPaths.map((finalPath, i) =>
        given && given[urls[i]]
          ? Promise.resolve(given[urls[i]])
          : fetchJson(finalPath),
      ),
    );

    const result: ModuleDescription = new ModuleDescription();
    moduleDescriptions.forEach((md, i) =>
      PortfolioLoader.mergeModuleDescription(
        result,
        md,
        finalPaths[i].substring(0, finalPaths[i].lastIndexOf("/")),
      ),
    );
    return result;
  }

  /** Appends the parts of a module description; usecases and services remember their module folder. */
  static mergeModuleDescription(
    target: ModuleDescription,
    md: ModuleDescription,
    moduleBaseUrl: string,
  ): void {
    md.commands?.forEach((c) => target.commands.push(c));
    md.usecases?.forEach((uc) => {
      (uc as any)[MODULE_BASE_URL_PROPERTY] = moduleBaseUrl;
      target.usecases.push(uc);
    });
    md.workspaces?.forEach((ws) => target.workspaces.push(ws));
    md.datastores?.forEach((ds) => target.datastores.push(ds));
    md.datasources?.forEach((ds) => target.datasources.push(ds));
    md.services?.forEach((sd) => {
      (sd as any)[MODULE_BASE_URL_PROPERTY] = moduleBaseUrl;
      target.services.push(sd);
    });
    md.staticUsecaseAssignments?.forEach((sua) =>
      target.staticUsecaseAssignments.push(sua),
    );
  }

  static getFullModuleUrl(
    portfolioLocation: string,
    moduleUrl: string,
  ): string {
    let basPath: string = portfolioLocation;
    if (basPath.endsWith("/portfolio")) {
      basPath = basPath.substring(0, basPath.indexOf("/portfolio"));
    }
    return this.combineUrl(basPath, moduleUrl);
  }

  /**
   * Loads the corporate identity of the product (portfolio.ciDescriptionUrl, relative to the
   * portfolio json). Optional: errors are logged and yield null, the shell starts with defaults.
   */
  static async loadCiDescription(
    portfolio: PortfolioDescription,
    portfolioLocation: string,
    draft?: DesignerDraft | null,
  ): Promise<UShellCiDescription | null> {
    if (draft && draft.ci !== undefined) return draft.ci;
    const ciUrl: string | null | undefined = portfolio.ciDescriptionUrl;
    if (!ciUrl || ciUrl.trim() === "") return null;
    try {
      const portfolioUrl: string = new URL(
        this.combineUrl(
          portfolioLocation,
          this._PortfolioUrl || "default.portfolio",
        ) + ".json",
        window.location.href,
      ).href;
      const finalUrl: string = new URL(ciUrl, portfolioUrl).href;
      const ci: UShellCiDescription = await fetchJson(finalUrl);
      // logos are relative to the ci description itself
      if (ci.logoUrlLight)
        ci.logoUrlLight = new URL(ci.logoUrlLight, finalUrl).href;
      if (ci.logoUrlDark)
        ci.logoUrlDark = new URL(ci.logoUrlDark, finalUrl).href;
      return ci;
    } catch (err) {
      console.warn(`The CI description '${ciUrl}' could not be loaded`, err);
      return null;
    }
  }

  static isPathAbsolute(path: string): boolean {
    return path.indexOf("://") > 0 || path.indexOf("//") === 0;
  }

  private static combineUrl(base: string, ex: string) {
    if (base && base !== "") {
      if (base.endsWith("/")) {
        return base + ex;
      }
      return base + "/" + ex;
    }
    return ex;
  }
}

async function fetchJson(url: string): Promise<any> {
  const response = await fetch(url, JSON_REQUEST);
  if (!response.ok) {
    throw new Error(
      `GET ${url} failed: ${response.status} ${response.statusText}`,
    );
  }
  return response.json();
}
