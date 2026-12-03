---
paths:
  - "drizzle/**"
  - "src/server/**"
  - "src/app/api/**"
  - "src/lib/validacao.ts"
  - "src/proxy.ts"
  - "**/auth/**"
  - "**/*.sql"
  - "scripts/**"
  - ".github/**"
  - "vercel.json"
  - "next.config.ts"
  - "Dockerfile*"
  - "**/docker-compose*.yml"
---

# Zona sensível

Você está mexendo em um arquivo onde um erro vaza dados, quebra o banco ou derruba a produção (a main publica direto na Vercel).

1. Só altere o que a tarefa pede explicitamente. Melhoria "aproveitando que estou aqui" fica para outra tarefa.
2. Toda leitura e escrita filtra pelo dono (`dono()`); o servidor decide, nunca o cliente.
3. Escreva o teste do caso negado antes do código.
4. Migration nunca destrutiva no mesmo deploy que tira o uso da coluna: as migrations rodam no build da Vercel antes do código novo.
5. Marque `requer_auditoria: sim` no relatório. O Claude faz uma auditoria dedicada antes do merge.
