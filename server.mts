import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { Writable } from "node:stream";
import {
  createServer as createViteServer,
  type ViteDevServer,
} from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT) || 5173;

async function createServer() {
  const app = new Hono();
  let vite: ViteDevServer;

  if (!isProduction) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
  }

  // SSR render for all routes
  app.get("*", async (c) => {
    const url = c.req.path;

    try {
      let template = fs.readFileSync(
        path.resolve(__dirname, "index.html"),
        "utf-8",
      );

      if (!isProduction && vite) {
        template = await vite.transformIndexHtml(url, template);
      }

      const { render } = isProduction
        ? // @ts-expect-error production bundle
          await import("./dist/server/entry-server.js")
        : await vite.ssrLoadModule("/src/entry-server.tsx");

      const { stream, relayEnvironment } = await render(url);

      // Serialize Relay store for client hydration.
      // Note: Relay's GC may have already cleaned up normalized records by this
      // point. The client will re-fetch any missing data via useLazyLoadQuery.
      // The primary SSR benefit is the server-rendered HTML — the Relay store
      // hydration is a secondary optimization.
      const source = relayEnvironment.getStore().getSource();
      const relayData = JSON.stringify(source.toJSON());

      // Inject relay data into template
      template = template
        .replace("<!--ssr-outlet-->", "")
        .replace(
          "</head>",
          `<script>window.__RELAY_DATA__ = ${relayData}</script></head>`,
        );

      // Split template to inject React stream between head and tail
      const [head, tail] = splitTemplate(template);

      // Stream the response using onShellReady
      const html = await new Promise<string>((resolve, reject) => {
        const chunks: Buffer[] = [];
        const writable = new Writable({
          write(chunk, _encoding, callback) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            callback();
          },
        });

        writable.write(head);
        const dest = stream.pipe(writable);
        dest.on("finish", () => {
          // React finished piping — now append the tail
          const tailBuf = Buffer.from(tail, "utf-8");
          chunks.push(tailBuf);
          resolve(Buffer.concat(chunks).toString("utf-8"));
        });
        dest.on("error", reject);
      });

      return c.html(html);
    } catch (e) {
      if (!isProduction && vite) {
        vite.ssrFixStacktrace(e as Error);
      }
      console.error(e);
      return c.html(
        `<h1>Server Error</h1><pre>${(e as Error).message}</pre>`,
        500,
      );
    }
  });

  serve({ fetch: app.fetch, port: PORT }, () => {
    console.log(`SSR dev server: http://localhost:${PORT}`);
  });
}

function splitTemplate(template: string): [string, string] {
  const rootStart = template.indexOf('<div id="root">');
  const rootEnd = template.indexOf("</div>", rootStart);

  if (rootStart === -1 || rootEnd === -1) {
    return [template, ""];
  }

  const head = template.slice(0, rootStart + '<div id="root">'.length);
  const tail = template.slice(rootEnd + "</div>".length);
  return [head, tail];
}

createServer();
