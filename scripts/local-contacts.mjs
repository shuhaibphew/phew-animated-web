// Run the existing Phew contact backend against a dedicated local database.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
const localCopy = resolve(project, ".local/backend");
const backend =
  process.env.PHEW_BACKEND_DIR ||
  (existsSync(localCopy)
    ? localCopy
    : resolve(project, "../../phew-web-new/backend"));
const requireBackend = createRequire(resolve(backend, "package.json"));
const mongoose = requireBackend("mongoose");
const database =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27391/phew_office";
process.env.FRONTEND_URL ||= "http://127.0.0.1:3107";
const { default: phew } = await import(
  pathToFileURL(resolve(backend, "src/app/app.js")).href
);
await mongoose.connect(database, { serverSelectionTimeoutMS: 5000 });

// Only expose the public enquiry endpoint on the office preview's listener.
const express = requireBackend("express");
const local = express();
local.all("/api/contacts", (request, response, next) => {
  if (request.method === "POST" || request.method === "OPTIONS")
    return phew(request, response, next);
  response.sendStatus(405);
});
const server = local.listen(5000, "127.0.0.1", () =>
  console.log("Local Phew contact endpoint listening on 127.0.0.1:5000"),
);
server.on("error", async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
function stop() {
  server.close(async () => {
    await mongoose.disconnect();
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
