const crypto = require("crypto");
const readline = require("readline");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question("New administrator password: ", function (password) {
  rl.close();
  if (!password || password.length < 12) {
    console.error("Password must contain at least 12 characters.");
    process.exitCode = 1;
    return;
  }
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  process.stdout.write("ADMIN_PASSWORD_HASH=scrypt$" + salt.toString("base64url") + "$" + hash.toString("base64url") + "\n");
});
