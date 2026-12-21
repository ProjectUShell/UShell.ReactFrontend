/*
 * Where the designer reads and writes its files. The dev server offers it for a local folder
 * (HttpDesignerStore + server/api.js); a BFF can offer the same operations later.
 */

export type FileKind = "portfolio" | "module" | "ci" | "json";

export interface DesignerFileInfo {
  /** relative to the folder, '/' as separator */
  path: string;
  kind: FileKind;
  size: number;
  /** ISO time */
  modified: string;
}

export interface DesignerFile {
  path: string;
  content: string;
  /** changes whenever the file changes; saving needs the version that was read */
  version: string;
}

export interface DesignerStore {
  list(): Promise<{ root: string; files: DesignerFileInfo[] }>;
  read(path: string): Promise<DesignerFile>;
  /** fails (409) when the file exists */
  create(
    path: string,
    content: string,
  ): Promise<{ path: string; version: string }>;
  /** fails (409) when the file was changed since `version` was read */
  save(
    path: string,
    content: string,
    version: string,
  ): Promise<{ path: string; version: string }>;
  rename(from: string, to: string): Promise<{ path: string }>;
  /** moves the file into the trash of the folder */
  remove(path: string): Promise<{ path: string; trash: string }>;
}

export class DesignerStoreError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
  /** someone else changed, created or deleted the file */
  get isConflict(): boolean {
    return this.status == 409;
  }
}
