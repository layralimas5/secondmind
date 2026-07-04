import { buildServer } from "./server.js";
import { env, googleEnabled } from "./env.js";
import { startNotifier } from "./notifier.js";
import { startCalendarSync } from "./calendar-sync.js";
import { startRecurringBilling } from "./recurring-billing.js";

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
    startNotifier(app.log);
    startRecurringBilling(app.log);
    if (googleEnabled) startCalendarSync(app.log);
  })
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
