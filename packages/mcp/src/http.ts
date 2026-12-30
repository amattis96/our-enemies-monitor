import { createServer, type Server, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";
import type { QueryEngine } from "../../../src/query/index.ts";
import { dailyEngine, handleJsonRpcMessage, MCP_PROTOCOL_VERSIONS } from "./server.ts";

/**
 * Streamable HTTP transport in its smallest form: one JSON answer per POST, no
 * sessions and no event stream. It has no authentication, encryption or rate
 * limit, so it listens on the loopback interface only: see README.md.
 */
export const HTTP_LIMITS = { bodyBytes: 64 * 1024, requestMs: 10_000 } as const;

const send = (res: ServerResponse, status: number, body?: unknown) => {
  res.writeHead(status, {
    "cache-control": "no-store",
    ...(body === undefined ? {} : { "content-type": "application/json" }),
    ...(status === 405 ? { allow: "POST" } : {}),
  });
  res.end(body === undefined ? undefined : JSON.stringify(body));
};
const failure = (code: number, message: string) => ({
  jsonrpc: "2.0",
  id: null,
  error: { code, message },
});

export function createHttpServer(options: {
  engine?: QueryEngine;
  /** Origins of browser clients. Requests without an Origin header are not from a browser. */
  allowedOrigins?: readonly string[];
}): Server {
  const current = dailyEngine(options.engine);
  const server = createServer(async (req, res) => {
    // Against DNS rebinding: a page of another site must not reach a local server.
    const { origin } = req.headers;
    if (origin !== undefined && !options.allowedOrigins?.includes(origin))
      return send(res, 403, failure(-32600, "Origin not allowed"));
    if (new URL(req.url ?? "/", "http://localhost").pathname !== "/mcp") return send(res, 404);
    if (req.method !== "POST") return send(res, 405);
    const version = req.headers["mcp-protocol-version"];
    if (version !== undefined && !MCP_PROTOCOL_VERSIONS.some((v) => v === version))
      return send(res, 400, failure(-32600, "Unsupported protocol version"));

    const chunks: Buffer[] = [];
    let size = 0;
    try {
      for await (const chunk of req) {
        size += (chunk as Buffer).length;
        if (size > HTTP_LIMITS.bodyBytes) {
          res.setHeader("connection", "close");
          return send(res, 413, failure(-32600, "Request too large"));
        }
        chunks.push(chunk as Buffer);
      }
    } catch {
      return; // The client went away.
    }
    let message: unknown;
    try {
      message = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(res, 400, failure(-32700, "Parse error"));
    }
    const answer = handleJsonRpcMessage(current(), message);
    return answer === null ? send(res, 202) : send(res, 200, answer);
  });
  server.requestTimeout = HTTP_LIMITS.requestMs;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.OEM_MCP_PORT ?? 8787);
  const allowedOrigins = (process.env.OEM_MCP_ORIGINS ?? "").split(",").filter(Boolean);
  createHttpServer({ allowedOrigins }).listen(port, "127.0.0.1", () => {
    console.error(`OEM MCP on http://127.0.0.1:${port}/mcp`);
  });
}
