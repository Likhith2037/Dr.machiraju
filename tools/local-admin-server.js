const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const root = path.resolve(__dirname, "..");
const localDir = path.join(root, "_local");
const host = "127.0.0.1";
const port = Number(process.env.ADMIN_PORT || 4177);

const allowedFiles = {
  site: "content/site.json",
  artist: "content/artist.json",
  recognition: "content/recognition.json",
  artworks: "content/artworks.json"
};

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(value));
}

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
}

function writeJson(relativePath, value) {
  fs.writeFileSync(path.join(root, relativePath), JSON.stringify(value, null, 2) + "\n", "utf8");
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", chunk => {
      body += chunk;
      if (body.length > 10 * 1024 * 1024) {
        reject(new Error("Request is too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function safeBackupName() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function copyProjectBackup(destination) {
  fs.mkdirSync(destination, { recursive: true });
  const entries = fs.readdirSync(root);
  for (const entry of entries) {
    if ([".git", "_site", "node_modules", "_local"].includes(entry)) continue;
    const source = path.join(root, entry);
    fs.cpSync(source, path.join(destination, entry), { recursive: true });
  }
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, shell: process.platform === "win32" });
    let output = "";
    child.stdout.on("data", chunk => output += chunk.toString());
    child.stderr.on("data", chunk => output += chunk.toString());
    child.on("close", code => {
      if (code === 0) resolve(output);
      else reject(new Error(output || `Command exited with code ${code}`));
    });
  });
}

function serveFile(response, relativePath) {
  const filePath = path.join(localDir, relativePath);
  if (!filePath.startsWith(localDir + path.sep)) {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendJson(response, 404, { error: "Not found" });
      return;
    }
    const extension = path.extname(filePath).toLowerCase();
    const type = extension === ".html" ? "text/html" : extension === ".js" ? "text/javascript" : "application/octet-stream";
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    response.end(data);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${host}:${port}`);

  if (url.pathname === "/" || url.pathname === "/admin.html") {
    serveFile(response, "admin.html");
    return;
  }

  if (url.pathname.startsWith("/preview/")) {
    const previewPath = path.join(root, "_site", url.pathname.slice("/preview/".length));
    if (!previewPath.startsWith(path.join(root, "_site") + path.sep)) {
      sendJson(response, 403, { error: "Forbidden" });
      return;
    }
    fs.readFile(previewPath, (error, data) => {
      if (error) {
        sendJson(response, 404, { error: "Preview not found. Run Build first." });
        return;
      }
      const previewExtension = path.extname(previewPath).toLowerCase();
      const type = previewExtension === ".html" ? "text/html" : previewExtension === ".css" ? "text/css" : previewExtension === ".js" ? "text/javascript" : "application/octet-stream";
      response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
      response.end(data);
    });
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    try {
      if (request.method === "GET" && url.pathname === "/api/content") {
        const result = {};
        for (const [key, relativePath] of Object.entries(allowedFiles)) {
          result[key] = readJson(relativePath);
        }
        sendJson(response, 200, result);
        return;
      }

      if (request.method === "PUT" && url.pathname.startsWith("/api/content/")) {
        const key = url.pathname.slice("/api/content/".length);
        if (!allowedFiles[key]) {
          sendJson(response, 404, { error: "Unknown content file" });
          return;
        }
        const value = await readBody(request);
        writeJson(allowedFiles[key], value);
        if (key === "artworks") {
          await runCommand(process.execPath, ["tools/sync-artworks.js"]);
        }
        sendJson(response, 200, { saved: key });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/backup") {
        const destination = path.join(localDir, "backups", safeBackupName());
        copyProjectBackup(destination);
        sendJson(response, 200, { backup: path.relative(root, destination) });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/build") {
        await runCommand("npm", ["run", "build"]);
        sendJson(response, 200, { built: true, output: "_site" });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/upload") {
        const body = await readBody(request);
        if (!body.dataUrl || !body.filename || !body.collection) throw new Error("Missing upload details");
        const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(body.dataUrl);
        if (!match) throw new Error("Only JPEG, PNG or WebP images are supported");
        const collection = body.collection.replace(/[^a-z0-9_-]/gi, "-");
        const filename = path.basename(body.filename).replace(/[^a-z0-9_.-]/gi, "-");
        const destinationDir = path.join(root, "assets", "img", collection);
        fs.mkdirSync(destinationDir, { recursive: true });
        const destination = path.join(destinationDir, filename);
        fs.writeFileSync(destination, Buffer.from(match[2], "base64"));
        sendJson(response, 200, { path: `assets/img/${collection}/${filename}` });
        return;
      }

      sendJson(response, 404, { error: "Not found" });
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  serveFile(response, url.pathname.slice(1));
});

server.listen(port, host, () => {
  console.log(`Local admin: http://${host}:${port}/`);
  console.log("The admin is only available on this computer.");
});
