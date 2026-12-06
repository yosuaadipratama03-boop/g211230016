// Pakai: npm run admin:hash
// Membuat nilai env untuk login admin. Password tidak disimpan di mana pun;
// hanya hash scrypt yang dicetak. Salin hasilnya ke Backend/.env (jangan di-commit).
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

import { hashPassword } from "../src/adminAuth.ts";

let muted = false;
const output = new Writable({
  write(chunk, encoding, callback) {
    if (!muted) process.stdout.write(chunk, encoding);
    callback();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    muted = hidden;
    rl.question("", (answer) => {
      muted = false;
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const username = (await ask("Username admin: ")).trim();
const password = await ask("Password admin (min. 12 karakter, tidak terlihat): ", true);
const confirm = await ask("Ulangi password: ", true);
rl.close();

if (!username) throw new Error("Username tidak boleh kosong.");
if (password.length < 12) throw new Error("Password minimal 12 karakter.");
if (password !== confirm) throw new Error("Password tidak sama.");

console.log("\nSalin tiga baris ini ke Backend/.env:\n");
console.log(`ADMIN_USERNAME=${username}`);
console.log(`ADMIN_PASSWORD_HASH='${hashPassword(password)}'`);
console.log(`ADMIN_SESSION_SECRET=${randomBytes(48).toString("base64url")}`);
