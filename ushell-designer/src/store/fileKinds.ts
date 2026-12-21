import { FileKind } from "./DesignerStore";
import { formatJson } from "./jsonFormat";

export interface FileKindInfo {
  kind: FileKind;
  /** plural, for the menu */
  label: string;
  /** singular */
  singular: string;
  /** icon name (lucide) */
  icon: string;
  /** file name for a name entered by the user */
  fileName: (name: string) => string;
  /** content of a new file */
  starter: (name: string) => unknown;
}

const slug = (name: string): string =>
  name
    .trim()
    .replace(/\.json$/i, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const fileKinds: FileKindInfo[] = [
  {
    kind: "portfolio",
    label: "Portfolios",
    singular: "Portfolio",
    icon: "briefcase",
    fileName: (name) =>
      slug(name).replace(/\.portfolio$/i, "") + ".portfolio.json",
    starter: (name) => ({
      applicationTitle: name.trim(),
      ciDescriptionUrl: "",
      landingWorkspaceName: "",
      moduleDescriptionUrls: [],
    }),
  },
  {
    kind: "module",
    label: "Modules",
    singular: "Module",
    icon: "package",
    fileName: (name) => slug(name).replace(/\.module$/i, "") + ".module.json",
    starter: (name) => ({
      moduleUid: slug(name).toLowerCase(),
      moduleTitle: name.trim(),
      moduleScopingKey: "",
      datastores: [],
      services: [],
      workspaces: [],
      usecases: [],
      staticUsecaseAssignments: [],
      commands: [],
    }),
  },
  {
    kind: "ci",
    label: "CI descriptions",
    singular: "CI description",
    icon: "palette",
    fileName: (name) => slug(name).replace(/\.ci$/i, "") + ".ci.json",
    starter: () => ({
      template: "classic",
      templateOptions: {},
      look: "business",
    }),
  },
  {
    kind: "json",
    label: "Other JSON files",
    singular: "JSON file",
    icon: "file",
    fileName: (name) => slug(name) + ".json",
    starter: () => ({}),
  },
];

export const kindInfo = (kind: FileKind): FileKindInfo =>
  fileKinds.find((k) => k.kind == kind) ?? fileKinds[fileKinds.length - 1];

/** text of a new file of a kind */
export function starterText(kind: FileKind, name: string): string {
  return formatJson(kindInfo(kind).starter(name));
}

/** the file name a name entered by the user becomes, or why it cannot */
export function checkNewName(
  kind: FileKind,
  name: string,
  existing: string[],
): { path: string } | { error: string } {
  if (!name.trim()) return { error: "Enter a name." };
  const folder: string = name.includes("/")
    ? name.slice(0, name.lastIndexOf("/") + 1)
    : "";
  const file: string = kindInfo(kind).fileName(name.slice(folder.length));
  if (!/^[A-Za-z0-9]/.test(file))
    return { error: "The name needs a letter or digit." };
  if (folder.split("/").some((p) => p == ".." || p.startsWith(".")))
    return { error: "Folders must not start with a dot." };
  const path: string = folder + file;
  if (existing.some((e) => e.toLowerCase() == path.toLowerCase()))
    return { error: `'${path}' exists already.` };
  return { path };
}
