import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = loadEnv(
    mode,
    process.cwd(),
  );
  if (
    !url ||
    !key ||
    (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1):/.test(url))
  )
    throw Error("Configure the Supabase project URL and publishable key.");
  if (
    !key.startsWith("sb_publishable_") &&
    !(
      key.startsWith("eyJ") &&
      JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon"
    )
  )
    throw Error("Only use the public Supabase key.");
  return {
    root: "app-site",
    envDir: false,
    plugins: [react(), tailwind()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    define: {
      "import.meta.env.VITE_PORTFOLIO_URL": JSON.stringify(process.env.VITE_PORTFOLIO_URL || ""),
      "import.meta.env.VITE_STATIC_APP": "true",
      "import.meta.env.VITE_DEMO_ONLY": "false",
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(key),
    },
    build: { outDir: "../dist/app", emptyOutDir: true },
  };
});
