import http from "node:http";
import { app } from "./app.js";
import { loadConfig } from "./config/env.js";
import { closeDatabase, initDatabase } from "./db/client.js";

/**
 * Démarre le serveur HTTP sur le port configuré ou le port spécifié.
 * Initialise la persistance SQLite, configure la journalisation sur stdout
 * et assure la gestion propre de SIGINT / SIGTERM.
 */
export function startServer(customPort?: number): Promise<http.Server> {
  const config = loadConfig();
  const port = customPort !== undefined ? customPort : config.port;

  initDatabase(config.databasePath);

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
        closeDatabase();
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
      closeDatabase();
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
