#!/usr/bin/env node
/**
 * Inicia os servidores SIMULADOS (scripts/mock-servers.mjs) e o `next dev`
 * apontando para eles, na porta 3100. Serve apenas para checagem local de
 * estados de interface. Não substitui a integração com Supabase e Spring reais.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const children = [];

children.push(spawn(process.execPath, ["scripts/mock-servers.mjs"], { cwd: root, stdio: "inherit" }));

const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
children.push(
  spawn(process.execPath, [nextBin, "dev", "--port", process.env.PORT ?? "3100"], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_simulado",
      SPRING_API_BASE_URL: "http://127.0.0.1:8081",
      APP_DEV_FAMILY_ID: "11111111-1111-4111-8111-111111111111",
    },
  }),
);

const stop = () => {
  for (const child of children) child.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
