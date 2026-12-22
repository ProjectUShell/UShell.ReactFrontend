/**
 * Where the designer's server interface is: next to the page of the designer. The dev server
 * serves it at the root ('/api/...'), a host can serve the designer below a path
 * ('/designer/' -> '/designer/api/...').
 */
export function apiBase(doc: Document = document): string {
  try {
    return new URL(".", doc.baseURI).pathname;
  } catch {
    return "/";
  }
}

/** the address of an interface of the designer server, e.g. apiUrl("api/files") */
export function apiUrl(relative: string, doc: Document = document): string {
  return apiBase(doc) + relative.replace(/^\/+/, "");
}
