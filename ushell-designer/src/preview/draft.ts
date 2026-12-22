import { DesignerStore } from "../store/DesignerStore";
import { FolderIndex, pathsOfKind } from "../model/folderIndex";
import { JsonObject, objectOf } from "../model/jsonDocument";
import { isOutside, relativeUrl, resolveIn } from "../model/paths";
import { apiUrl } from "../store/apiBase";

/**
 * What the shell shows in the preview (see DesignerPreview.ts of ushell-ts): the portfolio, the
 * module and CI descriptions of the folder it refers to. Everything else the shell loads itself.
 */
export interface DesignerDraft {
  portfolio: JsonObject;
  modules?: { [moduleDescriptionUrl: string]: JsonObject };
  ci?: JsonObject | null;
}

/** the file being edited, with its text in the editor (perhaps not saved) */
export interface EditedFile {
  path: string;
  kind: string;
  text: string;
}

const pictureExtensions = /\.(png|jpe?g|gif|webp|svg|ico)$/i;

/** the address of a picture a file refers to: from the designer server when it is in the folder */
export function pictureUrl(
  fromFile: string,
  url: string | null | undefined,
): string | null {
  if (!url || !url.trim()) return null;
  if (isOutside(url.trim())) return url.trim();
  const path: string | null = resolveIn(fromFile, url);
  return path && pictureExtensions.test(path)
    ? apiUrl(
        `api/pictures/${path.split("/").map(encodeURIComponent).join("/")}`,
      )
    : null;
}

/** absolute, for the shell in the frame (another origin) */
const absolutePicture = (
  fromFile: string,
  url: string | undefined,
  origin: string,
): string | undefined => {
  const picture: string | null = pictureUrl(fromFile, url);
  return picture && picture.startsWith(apiUrl("api/")) ? origin + picture : url;
};

/**
 * The portfolio that shows a file: the file itself, a portfolio of the folder referring to it
 * (the first by name) or a stand-in that contains only it.
 */
export async function portfolioFor(
  file: EditedFile,
  index: FolderIndex,
  read: (path: string) => Promise<string>,
): Promise<{ path: string; portfolio: JsonObject; standIn: boolean } | null> {
  if (file.kind == "portfolio") {
    const portfolio = objectOf(file.text);
    return portfolio ? { path: file.path, portfolio, standIn: false } : null;
  }
  if (file.kind != "ci" && file.kind != "module") return null;
  for (const path of pathsOfKind(index, "portfolio")) {
    const portfolio = objectOf(await read(path).catch(() => ""));
    if (!portfolio) continue;
    const urls: string[] =
      file.kind == "ci"
        ? [portfolio.ciDescriptionUrl]
        : Array.isArray(portfolio.moduleDescriptionUrls)
          ? portfolio.moduleDescriptionUrls
          : [];
    if (
      urls.some((u) => typeof u == "string" && resolveIn(path, u) == file.path)
    )
      return { path, portfolio, standIn: false };
  }
  const name: string = (file.path.split("/").pop() ?? "").replace(
    /(\.(ci|module))?\.json$/,
    "",
  );
  const path: string = file.path.replace(/[^/]*$/, "preview.portfolio.json");
  const url: string = relativeUrl(path, file.path);
  return {
    path,
    standIn: true,
    portfolio:
      file.kind == "ci"
        ? {
            applicationTitle: `Preview of ${name}`,
            ciDescriptionUrl: url,
            moduleDescriptionUrls: [],
          }
        : {
            applicationTitle: `Preview of ${name}`,
            moduleDescriptionUrls: [url],
          },
  };
}

/** the draft for the shell; texts of the folder through read, the edited file from the editor */
export async function buildDraft(
  file: EditedFile,
  index: FolderIndex,
  store: Pick<DesignerStore, "read">,
  origin: string,
): Promise<{
  draft: DesignerDraft;
  portfolioPath: string;
  standIn: boolean;
} | null> {
  const known: Set<string> = new Set(index.files.map((f) => f.path));
  const read = async (path: string): Promise<string> =>
    path == file.path ? file.text : (await store.read(path)).content;
  const found = await portfolioFor(file, index, read);
  if (!found) return null;
  const portfolio: JsonObject = { ...found.portfolio };
  for (const key of ["logoUrlLight", "logoUrlDark"])
    if (portfolio[key])
      portfolio[key] = absolutePicture(found.path, portfolio[key], origin);

  const modules: { [url: string]: JsonObject } = {};
  for (const url of Array.isArray(portfolio.moduleDescriptionUrls)
    ? portfolio.moduleDescriptionUrls
    : []) {
    const path: string | null =
      typeof url == "string" ? resolveIn(found.path, url) : null;
    if (!path || !(known.has(path) || path == file.path)) continue;
    const module = objectOf(await read(path).catch(() => ""));
    if (module) modules[url] = module;
  }

  let ci: JsonObject | null | undefined = undefined;
  const ciUrl: unknown = portfolio.ciDescriptionUrl;
  if (!ciUrl || (typeof ciUrl == "string" && ciUrl.trim() == "")) ci = null;
  else if (typeof ciUrl == "string") {
    const path: string | null = resolveIn(found.path, ciUrl);
    if (path && (known.has(path) || path == file.path)) {
      const value = objectOf(await read(path).catch(() => ""));
      if (value) {
        ci = { ...value };
        for (const key of ["logoUrlLight", "logoUrlDark"])
          if (ci[key]) ci[key] = absolutePicture(path, ci[key], origin);
      }
    }
  }
  return {
    draft: { portfolio, modules, ci },
    portfolioPath: found.path,
    standIn: found.standIn,
  };
}
