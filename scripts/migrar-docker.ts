// Entrada das migrações na imagem Docker: o esbuild empacota este arquivo num .mjs só,
// então o contêiner aplica migrações e seeds sem tsx nem o código-fonte.
import { migrar } from "./migrar";

migrar().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
