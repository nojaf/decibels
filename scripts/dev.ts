/**
 * Dev server with hot reload, using Bun's HTML imports.
 *
 * The microphone needs a secure context. `localhost` counts; a phone browsing
 * to your LAN address does not. For that, set TLS_CERT and TLS_KEY to a
 * certificate the phone trusts (mkcert makes one), or on Android use
 * chrome://inspect port forwarding so the phone sees it as localhost.
 */
import { basename, join } from "node:path";

import index from "../src/index.html";
import { bundle, WORKLET } from "./bundle.ts";

const root: string = new URL("..", import.meta.url).pathname;
const icons: string = join(root, "src/icons");
const port: number = Number(process.env["PORT"] ?? 3000);
const cert: string | undefined = process.env["TLS_CERT"];
const key: string | undefined = process.env["TLS_KEY"];

/**
 * Serves a file that is directly in `src/icons`. Only the file name counts: the
 * parameter can hold an encoded "../", and this server is open to the network.
 */
function icon(req: Bun.BunRequest<"/icons/:name">): Response {
  return new Response(Bun.file(join(icons, basename(req.params.name))));
}

/** Rebuilt per request, so edits to the worklet apply on the next Start. */
async function worklet(): Promise<Response> {
  return new Response(await bundle({ entry: WORKLET, minify: false }), {
    headers: { "content-type": "text/javascript; charset=utf-8" },
  });
}

const server: Bun.Server<undefined> = Bun.serve({
  port,
  hostname: "0.0.0.0",
  ...(cert !== undefined && key !== undefined
    ? { tls: { cert: Bun.file(cert), key: Bun.file(key) } }
    : {}),
  development: { hmr: true, console: true },
  routes: {
    "/": index,
    "/worklet.js": worklet,
    "/icons/:name": icon,
    // The manifest's start URL and icons are relative to the manifest itself,
    // and this is where Bun's dev server puts it. The page asks for the worklet
    // relative to its own URL, so the start URL needs that too.
    "/_bun/asset/": index,
    "/_bun/asset/worklet.js": worklet,
    "/_bun/asset/icons/:name": icon,
  },
  fetch(): Response {
    return new Response("Not found", { status: 404 });
  },
});

console.log(`decibels dev server on ${server.url}`);
