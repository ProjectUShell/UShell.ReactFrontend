// @ts-check
/*
 * Local storage of the designer: the JSON files of one folder (and its subfolders).
 * Used by the dev server (server/api.js); a BFF can offer the same operations later.
 *
 * Paths are relative to the folder, with '/' as separator. Only '.json' files are visible;
 * build and tool folders are skipped. Deleted files move to '.trash' in the folder.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const skippedFolders = new Set([
  "node_modules",
  "bin",
  "obj",
  ".git",
  ".vs",
  ".trash",
  "dist",
]);
const maxDepth = 5;

class StoreError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** @param {string} relative */
/** @type {{ [extension: string]: string }} */
const pictureTypes = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function kindOf(relative) {
  const name = relative.split("/").pop() || "";
  if (name.endsWith(".portfolio.json")) return "portfolio";
  if (name.endsWith(".ci.json")) return "ci";
  if (name == "module.json" || name.endsWith(".module.json")) return "module";
  return "json";
}

/** version of a content: changes whenever the file changes */
function versionOf(/** @type {Buffer|string} */ content) {
  return crypto.createHash("sha1").update(content).digest("hex").slice(0, 16);
}

/** @param {string} root */
function createFileStore(root) {
  const base = path.resolve(root);

  /** absolute path of a relative one; refuses everything outside the folder and non-JSON files */
  function resolve(
    /** @type {string} */ relative,
    /** @type {string[]} */ extensions = [".json"],
  ) {
    if (typeof relative != "string" || !relative.trim())
      throw new StoreError(400, "No path.");
    const normalized = relative.replace(/\\/g, "/");
    if (normalized.split("/").some((p) => p == ".." || p == "" || p == "."))
      throw new StoreError(400, "Invalid path.");
    if (!extensions.some((x) => normalized.toLowerCase().endsWith(x)))
      throw new StoreError(
        400,
        extensions.length == 1
          ? "Only .json files can be edited."
          : "Only pictures can be shown.",
      );
    if (normalized.split("/").some((p) => skippedFolders.has(p)))
      throw new StoreError(400, "This folder cannot be edited.");
    const full = path.resolve(base, normalized);
    if (!full.startsWith(base + path.sep))
      throw new StoreError(400, "Invalid path.");
    return full;
  }

  /** @returns {{ path: string, kind: string, size: number, modified: string }[]} */
  function list() {
    /** @type {{ path: string, kind: string, size: number, modified: string }[]} */
    const files = [];
    const walk = (
      /** @type {string} */ dir,
      /** @type {string} */ prefix,
      /** @type {number} */ depth,
    ) => {
      if (depth > maxDepth) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isSymbolicLink()) continue;
        const relative = prefix + entry.name;
        if (entry.isDirectory()) {
          if (!skippedFolders.has(entry.name) && !entry.name.startsWith("."))
            walk(path.join(dir, entry.name), relative + "/", depth + 1);
        } else if (
          entry.isFile() &&
          entry.name.toLowerCase().endsWith(".json")
        ) {
          const stat = fs.statSync(path.join(dir, entry.name));
          files.push({
            path: relative,
            kind: kindOf(relative),
            size: stat.size,
            modified: stat.mtime.toISOString(),
          });
        }
      }
    };
    if (fs.existsSync(base)) walk(base, "", 0);
    return files.sort((a, b) => a.path.localeCompare(b.path));
  }

  /** @param {string} relative @returns {{ path: string, content: string, version: string }} */
  function read(relative) {
    const full = resolve(relative);
    if (!fs.existsSync(full))
      throw new StoreError(404, `'${relative}' does not exist.`);
    const content = fs.readFileSync(full);
    return {
      path: relative,
      content: content.toString("utf8"),
      version: versionOf(content),
    };
  }

  /**
   * A picture of the folder (logos of CI descriptions), read only.
   * @param {string} relative @returns {{ content: Buffer, type: string }}
   */
  function readPicture(relative) {
    const full = resolve(relative, Object.keys(pictureTypes));
    if (!fs.existsSync(full))
      throw new StoreError(404, `'${relative}' does not exist.`);
    const extension = path.extname(full).toLowerCase();
    return { content: fs.readFileSync(full), type: pictureTypes[extension] };
  }

  /**
   * Writes a file. version: the version that was read - when the file changed meanwhile, nothing is
   * written (409). Without version the file must not exist yet (create).
   * @param {string} relative @param {string} content @param {string} [version]
   */
  function write(relative, content, version) {
    const full = resolve(relative);
    if (typeof content != "string") throw new StoreError(400, "No content.");
    const exists = fs.existsSync(full);
    if (version === undefined || version === null) {
      if (exists) throw new StoreError(409, `'${relative}' exists already.`);
    } else {
      if (!exists)
        throw new StoreError(409, `'${relative}' was deleted meanwhile.`);
      if (versionOf(fs.readFileSync(full)) != version)
        throw new StoreError(409, `'${relative}' was changed meanwhile.`);
    }
    fs.mkdirSync(path.dirname(full), { recursive: true });
    // write next to it and replace: a crash never leaves half a file
    const temporary = full + "." + process.pid + ".tmp";
    fs.writeFileSync(temporary, content, "utf8");
    try {
      fs.renameSync(temporary, full);
    } catch {
      // Windows refuses to replace a file another program (virus scanner, editor) holds open
      // for a moment: then write it directly
      fs.writeFileSync(full, content, "utf8");
      fs.rmSync(temporary, { force: true });
    }
    return { path: relative, version: versionOf(content) };
  }

  /** @param {string} from @param {string} to */
  function rename(from, to) {
    const source = resolve(from);
    const target = resolve(to);
    if (!fs.existsSync(source))
      throw new StoreError(404, `'${from}' does not exist.`);
    if (fs.existsSync(target))
      throw new StoreError(409, `'${to}' exists already.`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(source, target);
    return { path: to };
  }

  /** moves the file into '.trash' (nothing is deleted for good) @param {string} relative */
  function remove(relative) {
    const full = resolve(relative);
    if (!fs.existsSync(full))
      throw new StoreError(404, `'${relative}' does not exist.`);
    const trash = path.join(base, ".trash");
    fs.mkdirSync(trash, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const target = path.join(trash, stamp + "_" + relative.replace(/\//g, "_"));
    fs.renameSync(full, target);
    return {
      path: relative,
      trash: path.relative(base, target).replace(/\\/g, "/"),
    };
  }

  return { root: base, list, read, readPicture, write, rename, remove };
}

module.exports = { createFileStore, StoreError, kindOf, versionOf };
