import { defineConfig, type Plugin } from "vite";

import { loadEnv } from "vite";
import { readMarketplaceProduct } from "./server/marketplace.mjs";

// Bundle the prototype into one HTML file so it also opens from disk.
function standaloneHtml(): Plugin {
  return {
    name: "standalone-prototype",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const html = bundle["index.html"];
      if (html?.type !== "asset") return;
      let page = String(html.source).replace(/\r+\n/g, "\n");
      for (const [file, entry] of Object.entries(bundle)) {
        if (entry.type === "chunk" && entry.isEntry) {
          page = page.replace(
            /<script\b[^>]*src="[^"]+"[^>]*><\/script>/,
            () =>
              '<script type="module">' +
              entry.code.replace(/<\/script/gi, "<\\/script") +
              "</script>",
          );
          delete bundle[file];
        } else if (entry.type === "asset" && file.endsWith(".css")) {
          page = page.replace(
            /<link\b[^>]*rel="stylesheet"[^>]*>/,
            () => "<style>" + entry.source + "</style>",
          );
          delete bundle[file];
        }
      }
      html.source = page;
    },
  };
}

export default defineConfig(({ mode }) => {
  const { FORMA_PORT } = loadEnv(mode, process.cwd(), "FORMA_PORT");
  const aiOrigin = "http://127.0.0.1:" + (FORMA_PORT || "4174");

  return {
    plugins: [standaloneHtml(), {
      name: "marketplace-product",
      configureServer(server) {
        server.middlewares.use(readMarketplaceProduct);
      },
    }],
    server: {
      proxy: {
        "/api/ai": {
          target: aiOrigin,
          changeOrigin: true,
          configure(proxy) {
            proxy.on("proxyReq", (upstream, request) => {
              const origin = request.headers.origin;
              if (!origin || !URL.canParse(origin)) return;
              const source = new URL(origin);
              const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(source.hostname);
              if (loopback && source.protocol === "http:" && Number(source.port) === request.socket.localPort) {
                upstream.setHeader("Origin", aiOrigin);
              }
            });
          },
        },
      },
    },
  };
});
