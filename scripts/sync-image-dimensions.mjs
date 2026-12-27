import { readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const postsDir = path.join(root, "src/data/posts");
const manifestPath = path.join(root, "src/data/image-dimensions.json");
const publicDir = path.join(root, "public");
const allowMissing = process.argv.includes("--allow-missing");
const refresh = process.argv.includes("--refresh");

function collectSources(node, sources) {
  if (ts.isJsxExpression(node) && node.expression) {
    collectSources(node.expression, sources);
  } else if (ts.isArrayLiteralExpression(node)) {
    node.elements.forEach((item) => collectSources(item, sources));
  } else if (ts.isStringLiteralLike(node)) {
    if (node.text) sources.add(node.text);
  } else {
    const message = `Expected an image URL in ${node.getSourceFile().fileName}: ${node.getText()}`;
    if (!allowMissing) throw new Error(message);
    console.warn(message);
  }
}

async function findSources() {
  const sources = new Set();
  const imageProps = { ImageInEntry: "src", OgLink: "image", img: "src" };

  function visit(node) {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const prop = imageProps[node.tagName.getText()];
      const attribute = node.attributes.properties.find(
        (item) => ts.isJsxAttribute(item) && item.name.getText() === prop,
      );
      if (attribute?.initializer)
        collectSources(attribute.initializer, sources);
    }
    if (ts.isPropertyAssignment(node) && node.name.getText() === "imageUrl") {
      collectSources(node.initializer, sources);
    }
    ts.forEachChild(node, visit);
  }

  for (const post of await readdir(postsDir, { withFileTypes: true })) {
    if (!post.isDirectory()) continue;
    for (const name of await readdir(path.join(postsDir, post.name))) {
      if (!name.endsWith(".tsx")) continue;
      const file = path.join(postsDir, post.name, name);
      visit(
        ts.createSourceFile(
          file,
          await readFile(file, "utf8"),
          ts.ScriptTarget.Latest,
          true,
        ),
      );
    }
  }

  for (const file of await readdir(publicDir)) {
    if (/\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(file))
      sources.add(`/${file}`);
  }

  return [...sources].sort();
}

async function readPrefix(src, limit) {
  const response = await fetch(src, {
    headers: { Range: `bytes=0-${limit - 1}` },
    signal: AbortSignal.timeout(12_000),
  });
  if (
    !response.ok ||
    !response.body ||
    new URL(response.url).pathname === "/removed.png"
  ) {
    await response.body?.cancel();
    throw new Error(`Image unavailable (HTTP ${response.status})`);
  }

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (size < limit) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, limit - size);
      chunks.push(chunk);
      size += chunk.length;
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks, size);
}

async function measure(src) {
  if (src.startsWith("/") && !src.startsWith("//")) {
    const url = new URL(src, "https://local.invalid");
    const file = path.resolve(
      publicDir,
      `.${decodeURIComponent(url.pathname)}`,
    );
    if (!file.startsWith(`${publicDir}${path.sep}`))
      throw new Error("Invalid public path");
    const { autoOrient } = await sharp(file).metadata();
    return [autoOrient.width, autoOrient.height];
  }

  let metadataError;
  for (const limit of [4096, 131072, 2097152]) {
    const prefix = await readPrefix(src, limit);
    try {
      const { autoOrient } = await sharp(prefix).metadata();
      return [autoOrient.width, autoOrient.height];
    } catch (error) {
      metadataError = error;
      if (prefix.length < limit) break;
    }
  }
  throw metadataError;
}

const sources = await findSources();
const savedManifest = await readFile(manifestPath, "utf8");
const existing = JSON.parse(savedManifest);
const dimensions = new Map();
const pending = sources.filter((src) => {
  if (!refresh && Object.hasOwn(existing, src)) {
    dimensions.set(src, existing[src]);
    return false;
  }
  return true;
});

async function worker() {
  while (pending.length) {
    const src = pending.shift();
    try {
      const size = await measure(src);
      if (!size.every((value) => Number.isInteger(value) && value > 0)) {
        throw new Error("Image has no intrinsic dimensions");
      }
      dimensions.set(src, size);
    } catch (error) {
      if (Object.hasOwn(existing, src)) dimensions.set(src, existing[src]);
      console.warn(`${src}: ${error.message}`);
      if (!allowMissing) process.exitCode = 1;
    }
  }
}

await Promise.all(Array.from({ length: 8 }, worker));
const entries = sources.flatMap((src) => {
  const size = dimensions.get(src);
  return size ? [`  ${JSON.stringify(src)}: ${JSON.stringify(size)}`] : [];
});
const manifest = entries.length ? `{\n${entries.join(",\n")}\n}\n` : "{}\n";
if (manifest !== savedManifest) {
  const temporary = `${manifestPath}.${process.pid}.tmp`;
  await writeFile(temporary, manifest);
  await rename(temporary, manifestPath);
}
console.log(
  `Saved dimensions for ${dimensions.size}/${sources.length} images.`,
);
