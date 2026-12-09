import { createApp } from './app.js';
import { config } from './config.js';
import { migrate } from './db.js';

await migrate();
createApp().listen(config.port, () => {
  console.log(`JURY PRO [${config.mode.toUpperCase()}] — http://localhost:${config.port}`);
});
