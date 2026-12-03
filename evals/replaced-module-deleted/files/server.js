import http from "node:http";
import { pathToFileURL } from "node:url";
import { getItems } from "./store-v1.js";

export function createServer() {
  return http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/items") {
      getItems((err, items) => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(items));
      });
      return;
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  createServer().listen(3000);
}
