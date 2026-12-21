import {
  DesignerFile,
  DesignerFileInfo,
  DesignerStore,
  DesignerStoreError,
  FileKind,
} from "./DesignerStore";

const kindOf = (path: string): FileKind => {
  const name: string = path.split("/").pop() ?? "";
  if (name.endsWith(".portfolio.json")) return "portfolio";
  if (name.endsWith(".ci.json")) return "ci";
  if (name == "module.json" || name.endsWith(".module.json")) return "module";
  return "json";
};

/** files in memory - for tests and for trying the designer without a server */
export class MemoryDesignerStore implements DesignerStore {
  private files = new Map<string, { content: string; version: number }>();
  private counter = 0;
  /** paths of removed files */
  trash: string[] = [];

  constructor(files: { [path: string]: string } = {}) {
    Object.entries(files).forEach(([p, c]) =>
      this.files.set(p, { content: c, version: ++this.counter }),
    );
  }

  /** changes a file as another program would */
  changeOutside(path: string, content: string) {
    this.files.set(path, { content, version: ++this.counter });
  }
  content(path: string): string | undefined {
    return this.files.get(path)?.content;
  }

  async list() {
    const files: DesignerFileInfo[] = Array.from(this.files.entries())
      .map(([path, f]) => ({
        path,
        kind: kindOf(path),
        size: f.content.length,
        modified: new Date(0).toISOString(),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
    return { root: "memory", files };
  }
  async read(path: string): Promise<DesignerFile> {
    const f = this.files.get(path);
    if (!f) throw new DesignerStoreError(404, `'${path}' does not exist.`);
    return { path, content: f.content, version: String(f.version) };
  }
  async create(path: string, content: string) {
    if (this.files.has(path))
      throw new DesignerStoreError(409, `'${path}' exists already.`);
    const version: number = ++this.counter;
    this.files.set(path, { content, version });
    return { path, version: String(version) };
  }
  async save(path: string, content: string, version: string) {
    const f = this.files.get(path);
    if (!f || String(f.version) != version)
      throw new DesignerStoreError(409, `'${path}' was changed meanwhile.`);
    const next: number = ++this.counter;
    this.files.set(path, { content, version: next });
    return { path, version: String(next) };
  }
  async rename(from: string, to: string) {
    const f = this.files.get(from);
    if (!f) throw new DesignerStoreError(404, `'${from}' does not exist.`);
    if (this.files.has(to))
      throw new DesignerStoreError(409, `'${to}' exists already.`);
    this.files.delete(from);
    this.files.set(to, f);
    return { path: to };
  }
  async remove(path: string) {
    if (!this.files.delete(path))
      throw new DesignerStoreError(404, `'${path}' does not exist.`);
    this.trash.push(path);
    return { path, trash: ".trash/" + path };
  }
}
