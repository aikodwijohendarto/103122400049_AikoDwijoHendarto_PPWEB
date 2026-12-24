const { spawn } = require("node:child_process");
const path = require("node:path");

const rootDir = __dirname;
const beDir = path.join(rootDir, "inventaris-be");

const backend = spawn(process.execPath, ["dist/main.js"], {
  cwd: beDir,
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: process.env.PORT || "3003",
    HOST: process.env.HOST || "127.0.0.1",
  },
});

const frontend = spawn(process.execPath, ["serve-fe-prod.mjs"], {
  cwd: rootDir,
  stdio: "inherit",
  env: {
    ...process.env,
    WEB_PORT: process.env.WEB_PORT || "4175",
    HOST: process.env.HOST || "127.0.0.1",
  },
});

function shutdown() {
  backend.kill("SIGTERM");
  frontend.kill("SIGTERM");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
