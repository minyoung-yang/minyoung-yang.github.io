import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = new URL("../", import.meta.url);
const options = { cwd: root, stdio: "inherit" };
const server = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "dev", ...process.argv.slice(2)],
  options,
);

const watchers = new AbortController();
let timer;
let activeSync;
let syncQueued = false;

function syncImages() {
  if (watchers.signal.aborted) return;
  if (activeSync) {
    syncQueued = true;
    return;
  }

  syncQueued = false;
  const script = fileURLToPath(
    new URL("sync-image-dimensions.mjs", import.meta.url),
  );
  activeSync = spawn(process.execPath, [script, "--allow-missing"], options);
  activeSync.on("error", (error) =>
    console.warn(`Image sync: ${error.message}`),
  );
  activeSync.once("close", () => {
    activeSync = undefined;
    if (syncQueued) scheduleSync();
  });
}

function scheduleSync() {
  if (watchers.signal.aborted) return;
  clearTimeout(timer);
  timer = setTimeout(syncImages, 200);
}

for (const folder of ["src/data/posts/", "public/"]) {
  try {
    const watcher = watch(
      new URL(folder, root),
      { recursive: true, signal: watchers.signal },
      scheduleSync,
    );
    watcher.on("error", (error) =>
      console.warn(`Image sync (${folder}): ${error.message}`),
    );
  } catch (error) {
    console.warn(`Image sync (${folder}): ${error.message}`);
  }
}
syncImages();

function stopWatching() {
  watchers.abort();
  clearTimeout(timer);
  activeSync?.kill();
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    stopWatching();
    server.kill(signal);
  });
}

server.on("error", (error) => console.error(error.message));
server.once("close", (code, signal) => {
  stopWatching();
  process.exitCode =
    code ?? (signal === "SIGINT" ? 130 : signal === "SIGTERM" ? 143 : 1);
});
