# Meus 15

Organização financeira privada de uma festa de 15 anos: serviços e produtos, fornecedores, parcelas, pagamentos distribuídos, renegociações, cancelamentos, documentos e painel. Um proprietário com acesso por e-mail e senha; sem cadastro público e sem conta demonstrativa.

## Executar localmente

Requisitos: Node.js **24 LTS**, npm e Docker Desktop com containers Linux. Execute os comandos PowerShell na raiz deste repositório. As versões das dependências são exatas e o `package-lock.json` deve acompanhar suas alterações.

```powershell
npm ci
if (-not (Test-Path -LiteralPath '.env')) { Copy-Item .env.example .env }
```

Copie o arquivo somente na primeira instalação; preserve um `.env` existente. Substitua as duas ocorrências de `replace-with-a-local-password` por uma mesma senha local aleatória. Este comando faz a substituição sem exibir a senha:

```powershell
@'
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
const password = randomBytes(24).toString('hex');
writeFileSync('.env', readFileSync('.env', 'utf8').replaceAll('replace-with-a-local-password', password));
'@ | node --input-type=module

docker compose up -d
docker compose exec -T postgres pg_isready -U meus15 -d meus15
npm run db:migrate
```

Se o banco ainda estiver iniciando, aguarde e repita `pg_isready` antes da migração. O PostgreSQL fica em `127.0.0.1:15435`, com volume próprio; nenhum serviço existente na porta 5432 precisa ser interrompido. Alterar a senha no `.env` após inicializar o volume não altera a senha já cadastrada no PostgreSQL.

Crie o proprietário uma única vez. Use uma senha entre 12 e 256 caracteres; ela não precisa ser igual à senha do banco. O exemplo evita gravá-la nos argumentos ou no histórico do terminal:

```powershell
$env:OWNER_EMAIL = Read-Host 'E-mail do proprietário'
$ownerSecret = Read-Host 'Senha do proprietário (mínimo 12 caracteres)' -AsSecureString
try {
  $env:OWNER_PASSWORD = [System.Net.NetworkCredential]::new('', $ownerSecret).Password
  npm run owner:create
  if ($LASTEXITCODE -ne 0) { throw 'Não foi possível criar o proprietário.' }
} finally {
  Remove-Item Env:OWNER_EMAIL, Env:OWNER_PASSWORD -ErrorAction SilentlyContinue
  $ownerSecret.Dispose()
}

npm run dev
```

Abra **http://localhost:5173** e entre com a conta criada. Use esse endereço consistentemente: a origem autorizada por padrão é `http://localhost:5173`. A API usa a porta 3001; o Vite encaminha `/api` para ela. O comando de desenvolvimento também recompila o pacote compartilhado.

## Estrutura e regras

| Diretório | Responsabilidade |
| --- | --- |
| `apps/web` | React, Material UI, formulários, consultas e tema centralizado |
| `apps/api` | Fastify, autenticação, PostgreSQL, transações e arquivos privados |
| `packages/shared` | Schemas Zod, tipos e cálculos financeiros |
| `.specs` | Requisitos, decisões e matriz de verificação |

O sistema visual escolhido, **Álbum de memórias**, está documentado em [DESIGN.md](DESIGN.md), com tema claro/escuro, cores financeiras semânticas e componentes centralizados em `apps/web/src/theme`.

Valores monetários são **centavos inteiros**; R$ 12,34 corresponde a `1234`. Datas financeiras usam `YYYY-MM-DD`, com referência a `America/Sao_Paulo`. Contratado, pago e saldo gerais incluem itens ativos. Cancelados têm dívida encerrada e perda separada: pago menos devoluções efetivamente recebidas. O original contratado e o histórico de correções permanecem preservados. Excluir um pagamento é uma exclusão lógica, diferente de registrar uma devolução.

Arquivos ficam em `.data/uploads`, relativo à raiz do projeto, fora do diretório público. Documentos e comprovantes mantêm seus originais; fotos de referência são compactadas. HEIC/HEIF usam `heic-convert` e prévias WebP. Excluir um anexo oculta o acesso e conserva o arquivo privado para auditoria; seus bytes continuam no uso de armazenamento.

## Verificação

```powershell
npm run typecheck
npm run build
npm test -- packages/shared/src
```

Para incluir integração com PostgreSQL, crie um banco exclusivo:

```powershell
docker compose exec -T postgres createdb -U meus15 meus15_test
```

Acrescente `TEST_DATABASE_URL` ao `.env`: copie `DATABASE_URL` e troque somente o banco final de `/meus15` para `/meus15_test`, mantendo senha e porta 15435. Execute `npm test` para a suíte ou `npm test -- apps/api/test` somente para integração. O banco de testes deve terminar em `_test` e nunca conter dados reais. Não execute duas suítes de integração simultaneamente nesse banco. Esses comandos descrevem como verificar; o estado de execução e seus resultados são registrados em [.specs/codebase/TESTING.md](.specs/codebase/TESTING.md).

Para os fluxos no navegador:

```powershell
npx playwright install chromium
npm run test:e2e
```

O Playwright inicia frontend e API próprios nas portas 5174 e 3002. Cria e reutiliza apenas o banco `meus15_browser_test`, com dados sintéticos e uma conta restrita aos testes; o banco real não recebe essa conta. As capturas de desktop, celular e tema escuro ficam em `.impeccable/review`. O banco de desenvolvimento permanece sem proprietário até você executar `owner:create`.

Quantidade e valor unitário ficam preservados após criar o item. Corrija os demais dados na edição e use os ajustes para renegociar valores, mantendo o original e o histórico.

## Operação e referências

[docs/operacao.md](docs/operacao.md) contém variáveis, produção HTTPS, contrato da API e backup/restauração. O escopo completo está em [docs/referencia.md](docs/referencia.md), com decisões consolidadas em [.specs/features/v1/spec.md](.specs/features/v1/spec.md).

Referências consultadas na implementação: [versões do React](https://react.dev/versions), [Material UI](https://mui.com/material-ui/getting-started/) e [Fastify](https://fastify.dev/docs/latest/). O [diretório skills.sh](https://skills.sh/) foi consultado; as skills solicitadas já estavam disponíveis no ambiente e nenhuma skill adicional foi instalada.
