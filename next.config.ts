import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },

  cacheComponents: true,
  partialPrefetching: true,

  outputFileTracingIncludes: {
    "/api/games/*/world-move": [
      "./node_modules/stockfish/bin/stockfish-19-lite-single.js",
      "./node_modules/stockfish/bin/stockfish-19-lite-single.wasm",
    ],
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;