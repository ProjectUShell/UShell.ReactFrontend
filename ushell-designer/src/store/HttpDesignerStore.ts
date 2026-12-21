import {
  DesignerFile,
  DesignerFileInfo,
  DesignerStore,
  DesignerStoreError,
} from "./DesignerStore";

/** the file store of the dev server (server/api.js) */
export class HttpDesignerStore implements DesignerStore {
  constructor(private baseUrl: string = "") {}

  private async call<T>(
    method: string,
    path: string,
    body?: unknown,
    query: string = "",
  ): Promise<T> {
    const url =
      this.baseUrl +
      "/api/files" +
      (path ? "/" + path.split("/").map(encodeURIComponent).join("/") : "") +
      query;
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          // changes need it: a foreign page cannot send it (see server/api.js)
          ...(method == "GET" ? {} : { "X-UShell-Designer": "1" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new DesignerStoreError(0, "The designer server does not answer.");
    }
    const result: any = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new DesignerStoreError(
        response.status,
        result.error ?? `The server answered ${response.status}.`,
      );
    return result as T;
  }

  list() {
    return this.call<{ root: string; files: DesignerFileInfo[] }>("GET", "");
  }
  read(path: string) {
    return this.call<DesignerFile>("GET", path);
  }
  create(path: string, content: string) {
    return this.call<{ path: string; version: string }>("PUT", path, {
      content,
    });
  }
  save(path: string, content: string, version: string) {
    return this.call<{ path: string; version: string }>("PUT", path, {
      content,
      version,
    });
  }
  rename(from: string, to: string) {
    return this.call<{ path: string }>("POST", from, { to }, "?rename");
  }
  remove(path: string) {
    return this.call<{ path: string; trash: string }>("DELETE", path);
  }
}
