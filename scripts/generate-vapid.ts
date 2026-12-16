/** Erzeugt ein VAPID-Schlüsselpaar für Web-Push. Ausgabe in .env.local bzw. bei Vercel eintragen. */
import { generateVAPIDKeys } from "web-push";

const keys = generateVAPIDKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("VAPID_SUBJECT=mailto:hallo@example.ch");
