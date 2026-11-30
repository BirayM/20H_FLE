import http from "node:http";
import { app } from "./app.js";
import { resolvePort } from "./config/env.js";

/**
 * Démarre le serveur HTTP sur le port configuré ou le port spécifié.
 * Configure la journalisation sur stdout et la gestion propre de SIGINT / SIGTERM.
 */
export function startServer(customPort?: number): Promise<http.Server> {
  const port = customPort !== undefined ? customPort : resolvePort(process.env.PORT);

  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      const address = server.address();
      const actualPort = typeof address === "object" && address ? address.port : port;
      process.stdout.write(`[server] Écoute sur http://localhost:${actualPort}\n`);
      resolve(server);
    });

    server.on("error", (err) => {
      reject(err);
    });

    const shutdown = (signal: string) => {
      process.stdout.write(`\n[server] Signal ${signal} reçu, arrêt propre du serveur...\n`);
      server.close(() => {
        process.stdout.write("[server] Serveur arrêté avec succès.\n");
        process.exit(0);
      });
    };

    const sigintListener = () => shutdown("SIGINT");
    const sigtermListener = () => shutdown("SIGTERM");

    process.once("SIGINT", sigintListener);
    process.once("SIGTERM", sigtermListener);

    server.on("close", () => {
      process.removeListener("SIGINT", sigintListener);
      process.removeListener("SIGTERM", sigtermListener);
    });
  });
}

// Démarrage automatique si le module est exécuté directement hors environnement de tests
if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
  startServer().catch((err) => {
    process.stderr.write(`[server] Erreur fatale au démarrage: ${err.message}\n`);
    process.exit(1);
  });
}
