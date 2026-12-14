// Compile la version Cloudflare (OpenNext) avec les variables figées à la compilation.
import { execSync } from "node:child_process";
const env = { ...process.env, NEXT_PUBLIC_TARGET: "cloudflare", NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH ?? "/rh/paie" };
execSync("npx opennextjs-cloudflare build", { stdio: "inherit", env });