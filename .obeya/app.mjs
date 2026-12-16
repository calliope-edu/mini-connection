// Starts and stops this workspace's demo app (apps/demo) for Obeya workers.
//
//   node .obeya/app.mjs start    start Vite in the background on a free port (from 5400),
//                                wait until it answers, print its URL
//   node .obeya/app.mjs status   print the URL while it runs
//   node .obeya/app.mjs stop     stop the one this workspace started (no-op if none)
//
// Used instead of `npm run dev`, whose `mkdir -p … && cp …` fails in cmd, the shell npm runs
// scripts in on Windows. State lives in .obeya/run/ (gitignored): app.json ({ pid, port, url })
// and app.log. Stopping goes by the recorded PID, never by name: other workspaces run their own.

import { execFileSync, spawn } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const app = join(root, "apps", "demo");
const runDir = join(root, ".obeya", "run");
const stateFile = join(runDir, "app.json");
const logFile = join(runDir, "app.log");

const readState = () => {
  try {
    return JSON.parse(readFileSync(stateFile, "utf8"));
  } catch {
    return undefined;
  }
};

const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const answers = async (port) => {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/`, {
      signal: AbortSignal.timeout(5000),
    });
    return (await response.text()).includes("micro:bit connection demo");
  } catch {
    return false;
  }
};

// The PID alone is not enough: after a reboot it may belong to another program.
const running = async () => {
  const state = readState();
  return state && isAlive(state.pid) && (await answers(state.port))
    ? state
    : undefined;
};

// Vite listens on 127.0.0.1 only; `::` is probed for anything else that would answer on localhost.
// A host without IPv6 counts as free there.
const canListen = (port, host) =>
  new Promise((resolve) => {
    const server = createServer()
      .once("error", (e) =>
        resolve(e.code === "EAFNOSUPPORT" || e.code === "EADDRNOTAVAIL"),
      )
      .once("listening", () => server.close(() => resolve(true)))
      .listen({ port, host });
  });

const freePort = async (from) => {
  for (let port = from; port < from + 200; port++) {
    if ((await canListen(port, "127.0.0.1")) && (await canListen(port, "::"))) {
      return port;
    }
  }
  throw new Error(`no free port in ${from}-${from + 199}`);
};

const kill = (pid) => {
  if (process.platform === "win32") {
    execFileSync("taskkill", ["/T", "/F", "/PID", String(pid)], {
      stdio: "ignore",
    });
  } else {
    process.kill(-pid, "SIGTERM");
  }
};

const start = async () => {
  const state = await running();
  if (state) {
    console.log(`Already running (pid ${state.pid}): ${state.url}`);
    return;
  }
  mkdirSync(runDir, { recursive: true });
  // What the app's `copy-hex` script does: the example programs its Flash tab offers.
  const hexFiles = join(root, "hex-files");
  for (const name of readdirSync(hexFiles).filter((f) => f.endsWith(".hex"))) {
    cpSync(join(hexFiles, name), join(app, "public", "hex-files", name));
  }
  const vite = join(
    dirname(
      createRequire(join(app, "package.json")).resolve("vite/package.json"),
    ),
    "bin",
    "vite.js",
  );
  const port = await freePort(5400);
  const url = `http://localhost:${port}/`;
  const log = openSync(logFile, "w");
  const child = spawn(
    process.execPath,
    [vite, "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    {
      cwd: app,
      detached: true,
      stdio: ["ignore", log, log],
      windowsHide: true,
    },
  );
  child.unref();
  writeFileSync(stateFile, JSON.stringify({ pid: child.pid, port, url }));

  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    // With --strictPort ours exits when another workspace took the port meanwhile, so an answer
    // counts only while ours is alive.
    const ok = await answers(port);
    if (!isAlive(child.pid)) {
      rmSync(stateFile, { force: true });
      throw new Error(`Vite exited, see ${logFile}`);
    }
    if (ok) {
      console.log(`Running (pid ${child.pid}): ${url}`);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  kill(child.pid);
  rmSync(stateFile, { force: true });
  throw new Error(`No answer on ${url} within a minute, see ${logFile}`);
};

const stop = async () => {
  const state = await running();
  if (state) {
    kill(state.pid);
    console.log(`Stopped (pid ${state.pid})`);
  } else {
    console.log("Not running");
  }
  rmSync(stateFile, { force: true });
};

const status = async () => {
  const state = await running();
  console.log(
    state ? `Running (pid ${state.pid}): ${state.url}` : "Not running",
  );
};

const command = { start, stop, status }[process.argv[2]];
if (command) {
  await command();
} else {
  console.error("usage: node .obeya/app.mjs start|status|stop");
  process.exitCode = 2;
}
