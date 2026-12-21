// @ts-check
/*
 * HTTP interface of the file store, mounted by the dev server (webpack.config.js):
 *
 *   GET    /api/files                 list
 *   GET    /api/files/<path>          { path, content, version }
 *   PUT    /api/files/<path>          { content, version? }  -> { path, version }   (no version: create)
 *   POST   /api/files/<path>?rename   { to }                 -> { path }
 *   DELETE /api/files/<path>          moves the file to '.trash'
 *   GET    /api/pictures/<path>       a picture of the folder (logos), read only
 *
 * Only for the local machine: requests must name localhost as host (no DNS rebinding) and changes
 * need the header 'X-UShell-Designer' (a foreign page cannot send it without a CORS preflight,
 * which this server never answers).
 */
const fs = require("fs");
const path = require("path");
const { createFileStore, StoreError } = require("./fileStore");

const localHosts = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const maxBody = 5 * 1024 * 1024;

/** copies the starter files into an empty or missing folder */
function prepareFolder(/** @type {string} */ folder) {
  if (fs.existsSync(folder) && fs.readdirSync(folder).length > 0) return;
  fs.mkdirSync(folder, { recursive: true });
  const starter = path.join(__dirname, "starter");
  for (const name of fs.readdirSync(starter))
    fs.copyFileSync(path.join(starter, name), path.join(folder, name));
}

/** @param {import('http').IncomingMessage} req @returns {Promise<any>} */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    /** @type {Buffer[]} */
    const chunks = [];
    req.on("data", (/** @type {Buffer} */ c) => {
      size += c.length;
      if (size > maxBody) reject(new StoreError(413, "The file is too large."));
      else chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(
          chunks.length
            ? JSON.parse(Buffer.concat(chunks).toString("utf8"))
            : {},
        );
      } catch {
        reject(new StoreError(400, "The request is not JSON."));
      }
    });
    req.on("error", reject);
  });
}

/**
 * @param {string} folder
 * @returns {(req: import('http').IncomingMessage, res: import('http').ServerResponse, next: () => void) => void}
 */
function createApi(folder) {
  const store = createFileStore(folder);
  const send = (
    /** @type {import('http').ServerResponse} */ res,
    /** @type {number} */ status,
    /** @type {any} */ body,
  ) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(body));
  };
  return (req, res, next) => {
    const url = new URL(req.url || "/", "http://localhost");
    const pictures = url.pathname.startsWith("/api/pictures/");
    if (
      url.pathname != "/api/files" &&
      !url.pathname.startsWith("/api/files/") &&
      !pictures
    )
      return next();
    (async () => {
      if (!localHosts.test(req.headers.host || ""))
        throw new StoreError(403, "Only for this machine.");
      const method = req.method || "GET";
      if (pictures) {
        if (method != "GET") throw new StoreError(405, "Not allowed.");
        const picture = store.readPicture(
          decodeURIComponent(url.pathname.slice("/api/pictures/".length)),
        );
        res.statusCode = 200;
        res.setHeader("Content-Type", picture.type);
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        // an SVG opened on its own must not run scripts
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; style-src 'unsafe-inline'",
        );
        return res.end(picture.content);
      }
      if (method != "GET" && !req.headers["x-ushell-designer"])
        throw new StoreError(403, "Changes need the header X-UShell-Designer.");
      const relative = decodeURIComponent(
        url.pathname.slice("/api/files/".length),
      );
      if (url.pathname == "/api/files") {
        if (method != "GET") throw new StoreError(405, "Not allowed.");
        return send(res, 200, { root: store.root, files: store.list() });
      }
      if (method == "GET") return send(res, 200, store.read(relative));
      if (method == "PUT") {
        const body = await readBody(req);
        return send(
          res,
          200,
          store.write(relative, body.content, body.version),
        );
      }
      if (method == "POST" && url.searchParams.has("rename")) {
        const body = await readBody(req);
        return send(res, 200, store.rename(relative, body.to));
      }
      if (method == "DELETE") return send(res, 200, store.remove(relative));
      throw new StoreError(405, "Not allowed.");
    })().catch((/** @type {any} */ e) =>
      send(res, e instanceof StoreError ? e.status : 500, {
        error:
          e instanceof StoreError
            ? e.message
            : "The file could not be processed: " + e.message,
      }),
    );
  };
}

module.exports = { createApi, prepareFolder };
