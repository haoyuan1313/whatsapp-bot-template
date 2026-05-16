import { createApp } from './app.js';
import { assertTwilioEnv, config } from './config.js';

assertTwilioEnv();

const app = createApp();

app.listen(config.port, () => {
  console.info(`CartHire WhatsApp · http://localhost:${config.port}`);
  console.info(`Orchestrator + specialists (POST /whatsapp). Say "menu" / "services" / "list" for the interactive picker.`);
});
