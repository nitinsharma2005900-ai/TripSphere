import { randomBytes } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';
const secret = () => randomBytes(32).toString('hex');
if (existsSync('.env')) throw new Error('.env already exists. Keep your existing local configuration.');
writeFileSync('.env', `POSTGRES_USER=tripsphere\nPOSTGRES_DB=tripsphere\nPOSTGRES_PASSWORD=${secret()}\nJWT_SECRET=${secret()}\nSANDBOX_WEBHOOK_SECRET=${secret()}\nSEED_PASSWORD=${secret()}\n`, { mode:0o600 });
console.log('Created private local .env. Start the stack with docker compose up --build. Set private staff credentials before exposing the application.');
