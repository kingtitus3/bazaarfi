import { startWsServer } from "./ws/server";
import { startPoller } from "./ingest/poller";
import { startJobs } from "./jobs";

async function main() {
  console.log("BazaarFi indexer starting…");
  startWsServer();
  startJobs();
  await startPoller();
}

main().catch((e) => {
  console.error("Fatal indexer error:", e);
  process.exit(1);
});
