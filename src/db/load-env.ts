/** Loads `.env.local` then `.env` for CLI scripts (Next.js loads them itself). */
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });
