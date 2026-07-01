import { buildServer } from "./server.js";
import { env, googleEnabled } from "./env.js";

const app = buildServer();

app
  .listen({ port: env.API_PORT, host: env.API_HOST })
  .then((address) => {
    app.log.info(`SecondMind API ouvindo em ${address}`);
    app.log.info(
      googleEnabled
        ? "Google Calendar: habilitado"
        : "Google Calendar: desabilitado (configure o .env)",
    );
  })
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
