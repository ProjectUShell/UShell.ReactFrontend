import { DesignerFileInfo, DesignerStore } from "../store/DesignerStore";
import { JsonObject, objectOf } from "./jsonDocument";

/** what the files of the folder declare - for proposals in the forms */
export interface FolderIndex {
  files: DesignerFileInfo[];
  /** module descriptions of the folder by path (only the readable ones) */
  modules: { [path: string]: JsonObject };
}

export const emptyIndex: FolderIndex = { files: [], modules: {} };

export async function loadFolderIndex(
  store: DesignerStore,
  files: DesignerFileInfo[],
): Promise<FolderIndex> {
  const modules: { [path: string]: JsonObject } = {};
  await Promise.all(
    files
      .filter((f) => f.kind == "module")
      .map(async (f) => {
        try {
          const module = objectOf((await store.read(f.path)).content);
          if (module) modules[f.path] = module;
        } catch {
          // deleted meanwhile: no proposals from it
        }
      }),
  );
  return { files, modules };
}

const keysOf = (index: FolderIndex, list: string, key: string): string[] =>
  [
    ...new Set(
      Object.values(index.modules).flatMap((m) =>
        Array.isArray(m[list])
          ? m[list]
              .map((x: any) => x?.[key])
              .filter((k: any) => typeof k == "string")
          : [],
      ),
    ),
  ].sort();

export const workspaceKeys = (index: FolderIndex) =>
  keysOf(index, "workspaces", "workspaceKey");
export const usecaseKeys = (index: FolderIndex) =>
  keysOf(index, "usecases", "usecaseKey");
export const commandKeys = (index: FolderIndex) =>
  keysOf(index, "commands", "uniqueCommandKey");

export const pathsOfKind = (index: FolderIndex, kind: string): string[] =>
  index.files.filter((f) => f.kind == kind).map((f) => f.path);
