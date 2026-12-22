import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { attachGameServer } from "./src/server/game";

const port = parseInt(process.env.PORT || "3000", 10);
const hostname = process.env.HOSTNAME || "0.0.0.0";
const dev = process.env.NODE_ENV !== "production";

const app = next({ dev, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(httpServer, {
    path: "/socket.io",
    // Leave other WebSocket upgrades (Next.js dev HMR) alone.
    destroyUpgrade: false,
  });
  attachGameServer(io);

  const upgrade = app.getUpgradeHandler();
  httpServer.on("upgrade", (req, socket, head) => {
    if (!req.url?.startsWith("/socket.io")) upgrade(req, socket, head);
  });

  httpServer.listen(port, hostname, () => {
    console.log(
      `> Quizz prêt sur http://localhost:${port} (${dev ? "développement" : "production"})`,
    );
  });
});
