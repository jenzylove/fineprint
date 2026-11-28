import type { NextConfig } from "next";

// Always define the UI fixture flag at build time so the bundler can drop the dev fixture
// (src/components/__dev__) from production builds. Only NEXT_PUBLIC_UI_FIXTURE=1 turns it on.
const config: NextConfig = {
  env: { NEXT_PUBLIC_UI_FIXTURE: process.env.NEXT_PUBLIC_UI_FIXTURE === "1" ? "1" : "0" },
};

export default config;
