require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const os = require("os");

const app = express();
const PORT = process.env.PORT || 8080;
const MOVIES_DIR = process.env.MOVIES_DIR || path.join(os.homedir(), "Videos");

const VIDEO_EXTENSIONS = new Set([
  ".mp4", ".mkv", ".avi", ".mov", ".webm", ".m4v", ".flv", ".wmv", ".ts", ".m2ts"
]);

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.static(path.join(__dirname, "public")));

// ─── Helper: get LAN IP ───────────────────────────────────────────────────────
function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === "IPv4" && !net.internal) return net.address;
    }
  }
  return "localhost";
}

// ─── Helper: walk directory recursively ──────────────────────────────────────
function walkDir(dir, base = dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(walkDir(fullPath, base));
    } else if (VIDEO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      const relativePath = path.relative(base, fullPath);
      const stats = fs.statSync(fullPath);
      const sizeMB = (stats.size / 1024 / 1024).toFixed(1);
      const sizeGB = (stats.size / 1024 / 1024 / 1024).toFixed(2);
      const displaySize = stats.size > 1024 * 1024 * 1024
        ? `${sizeGB} GB`
        : `${sizeMB} MB`;

      // Build title from filename
      const ext = path.extname(entry.name);
      const rawTitle = path.basename(entry.name, ext)
        .replace(/[._]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      results.push({
        title: rawTitle,
        file: entry.name,
        relativePath,
        size: displaySize,
        ext: ext.replace(".", "").toUpperCase(),
        mtime: stats.mtimeMs
      });
    }
  }
  return results;
}

// ─── API: list movies ─────────────────────────────────────────────────────────
app.get("/api/movies", (req, res) => {
  try {
    const movies = walkDir(MOVIES_DIR);
    movies.sort((a, b) => a.title.localeCompare(b.title));
    res.json({ movies, dir: MOVIES_DIR });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Stream: serve video with range support ───────────────────────────────────
app.get("/stream/*", (req, res) => {
  const relPath = decodeURIComponent(req.params[0]);
  const filePath = path.join(MOVIES_DIR, relPath);

  // Security: prevent directory traversal
  if (!filePath.startsWith(path.resolve(MOVIES_DIR))) {
    return res.status(403).send("Forbidden");
  }

  if (!fs.existsSync(filePath)) {
    return res.status(404).send("File not found");
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  const ext = path.extname(filePath).toLowerCase();

  const mimeMap = {
    ".mp4": "video/mp4",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
    ".avi": "video/x-msvideo",
    ".mov": "video/quicktime",
    ".m4v": "video/mp4",
    ".flv": "video/x-flv",
    ".wmv": "video/x-ms-wmv",
    ".ts": "video/mp2t",
    ".m2ts": "video/mp2t"
  };
  const contentType = mimeMap[ext] || "video/mp4";

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${fileSize}`,
      "Accept-Ranges": "bytes",
      "Content-Length": chunkSize,
      "Content-Type": contentType
    });

    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      "Content-Length": fileSize,
      "Content-Type": contentType,
      "Accept-Ranges": "bytes"
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

// ─── Start server ─────────────────────────────────────────────────────────────
app.listen(PORT, "0.0.0.0", () => {
  const lanIp = getLanIp();
  console.log("\n");
  console.log("  ╔════════════════════════════════════════╗");
  console.log("  ║        🎬  Local Player  🎬            ║");
  console.log("  ╚════════════════════════════════════════╝");
  console.log(`\n  📁 Movies folder : ${MOVIES_DIR}`);
  console.log(`\n  🖥  Localhost     : http://localhost:${PORT}`);
  console.log(`  📱 Local network  : http://${lanIp}:${PORT}`);
  console.log("\n  Open the network URL on your phone or tablet.\n");
});
