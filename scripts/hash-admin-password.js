const crypto = require("crypto");
const { StringDecoder } = require("string_decoder");
if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") { console.error("Run this script in an interactive terminal so the password is not echoed."); process.exit(1); }
const decoder = new StringDecoder("utf8");
let password = "";
process.stdout.write("New administrator password (hidden): ");
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdin.on("data", function (chunk) {
  const input = decoder.write(chunk);
  for (const character of input) {
    if (character === "\u0003") { process.stdout.write("\nCancelled.\n"); process.exit(1); }
    if (character === "\r" || character === "\n") {
      process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write("\n");
      if (password.length < 12) { console.error("Password must contain at least 12 characters."); process.exit(1); }
      const salt = crypto.randomBytes(16); const hash = crypto.scryptSync(password, salt, 64);
      process.stdout.write("ADMIN_PASSWORD_HASH=scrypt$" + salt.toString("base64url") + "$" + hash.toString("base64url") + "\n");
      password = ""; process.exit(0);
    }
    if (character === "\u007f" || character === "\b") { password = password.slice(0, -1); process.stdout.write("\b \b"); }
    else { password += character; process.stdout.write("*"); }
  }
});
