# Operação

Os comandos abaixo usam PowerShell na raiz do repositório. O preparo inicial, a criação do proprietário e os testes estão no [README](../README.md). Não há conta padrão nem recuperação pública de senha. O comando `owner:create` recusa um segundo proprietário.

## Configuração

| Variável | Uso |
| --- | --- |
| `NODE_ENV` | `development` local; `production` na publicação |
| `PORT` | API, padrão 3001 |
| `HOST` | Escuta da API, padrão `127.0.0.1`; use uma interface externa somente conforme a hospedagem |
| `APP_ORIGIN` | Origem exata do navegador; local `http://localhost:5173`, produção `https://seu-dominio` |
| `COOKIE_SECURE` | `false` local; `true` obrigatório em produção |
| `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD` | Credenciais usadas pelo Compose; padrões de usuário e banco `meus15` |
| `POSTGRES_PORT` | Porta local do Compose, padrão 15435 |
| `DATABASE_URL` | Conexão privada da API; mesma senha e porta do banco |
| `TEST_DATABASE_URL` | Banco dedicado `meus15_test`, mesma instância local; somente testes |
| `UPLOAD_DIR` | Diretório privado, padrão `.data/uploads`, resolvido a partir da raiz do projeto |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | Apenas durante a criação administrativa; senha de 12 a 256 caracteres |

`.env`, dados locais e uploads são ignorados pelo Git. Não coloque credenciais em arquivos do frontend ou variáveis `VITE_*`. Se montar uma URL manualmente, codifique caracteres especiais da senha no componente de senha da URL. Não aplique essa codificação ao valor de `POSTGRES_PASSWORD`.

O Compose publica apenas PostgreSQL 17 Alpine em loopback, com volume nomeado e healthcheck. `docker compose stop` preserva o volume. Remover volumes elimina os dados; isso não faz parte do procedimento normal de operação.

## Produção

Prepare um ambiente próprio com Node.js 24, PostgreSQL, armazenamento privado persistente e certificado HTTPS. Não publique o banco na internet. Configure uma senha própria e os valores de produção antes de iniciar:

```dotenv
NODE_ENV=production
APP_ORIGIN=https://seu-dominio
COOKIE_SECURE=true
PORT=3001
UPLOAD_DIR=.data/uploads
```

Mantenha `DATABASE_URL` no ambiente privado do servidor ou no `.env` da raiz. A aplicação recusa produção sem origem HTTPS e cookie seguro. Compile e aplique migrações antes de subir o processo:

```powershell
npm ci
npm run build
npm run db:migrate
npm run start --workspace @meus-15/api
```

O servidor de produção entrega `apps/web/dist` quando esse build existe e encaminha rotas da interface para `index.html`; preserve também `apps/api/migrations` na distribuição. Configure um proxy HTTPS da origem pública para `127.0.0.1:3001`. Assim, interface e `/api/v1` compartilham domínio, protocolo e porta pública. Preserve o cabeçalho `Origin` enviado pelo navegador.

Se hospedar o frontend separadamente, o proxy deve servir seu build e encaminhar `/api/v1` à API na mesma origem pública. Não exponha o processo Vite de desenvolvimento como servidor de produção. Configure o proxy para aceitar uploads de até 20 MiB, mais a pequena sobrecarga de multipart. Use um gerenciador de processos ou serviço do sistema para reiniciar a API e persistir os diretórios corretos. Publicação, infraestrutura e restauração não devem ser consideradas verificadas sem execução própria nesse ambiente.

## API

Prefixo `/api/v1`. JSON usa centavos inteiros e datas `YYYY-MM-DD`. Identificadores são UUIDs. As rotas privadas exigem o cookie `meus15_session`, HttpOnly e SameSite Strict. Login exige `Origin` igual a `APP_ORIGIN`. Depois do login, obtenha `csrfToken` da resposta ou de `GET /sessao`; envie `X-CSRF-Token` e `Origin` em todas as mutações autenticadas.

| Método e caminho | Operação | `Idempotency-Key` |
| --- | --- | --- |
| `GET /health` | Verifica conexão com PostgreSQL, sem autenticação | — |
| `POST`, `GET`, `DELETE /sessao` | Entrar, consultar sessão/CSRF, sair | — |
| `GET`, `PUT /festa` e `/preferencias` | Dados da festa, tema, alertas, painel e uso de armazenamento | — |
| `GET`, `POST /categorias` e `/fornecedores` | Listar e cadastrar | — |
| `PATCH`, `DELETE /categorias/:id` e `/fornecedores/:id` | Editar e excluir; exclusão desvincula itens | — |
| `GET`, `POST /itens`; `GET`, `PATCH /itens/:id` | Lista, criação, detalhes completos e edição | Obrigatória na criação |
| `PUT /itens/:id/parcelas` | Revisar programação preservando pagamentos | Obrigatória |
| `DELETE /itens/:id/parcelas/:parcelaId/vencimento` | Remover somente a data do vencimento | Obrigatória |
| `POST /itens/:id/pagamentos` | Pagamento único com distribuição entre parcelas | Obrigatória |
| `PATCH`, `DELETE /pagamentos/:id` | Correção com histórico ou exclusão lógica | Obrigatória |
| `POST /itens/:id/ajustes/previa` | Proposta de redistribuição, sem gravação | — |
| `POST /itens/:id/ajustes` | Confirmar desconto ou acréscimo | Obrigatória |
| `POST /itens/:id/cancelamento` e `/devolucoes` | Cancelar ou registrar devolução recebida | Obrigatória |
| `GET /dashboard` e `/avisos` | Totais, gráficos e compromissos | — |
| `GET`, `POST /anexos` | Listar por vínculo ou enviar um arquivo multipart | Obrigatória no envio |
| `GET`, `PATCH`, `DELETE /anexos/:id` | Metadados, renomear/descrição ou exclusão lógica | — |
| `GET /anexos/:id/conteudo` | Original; `?preview=true` para visualização | — |

Use uma chave aleatória por operação, de 8 a 200 caracteres, e reutilize **a mesma chave e o mesmo conteúdo** ao repetir após falha de rede. Reusar a chave com conteúdo diferente retorna 409. As mutações financeiras bloqueiam o item e gravam dados e resposta idempotente na mesma transação. Upload é uma operação separada: se falhar após registrar o pagamento, repita somente o envio, com sua própria chave.

Filtros de itens: `categoryId`, `supplierId`, `q`; `categoryId=none` seleciona **Sem categoria**. Anexos usam `multipart/form-data` com `file`, `itemId`, `kind`, `description` opcional e, quando aplicável, somente um entre `paymentId` e `refundId`. A listagem de anexos exige pelo menos um desses vínculos.

Limites por arquivo: JPG/JPEG, PNG e WebP até 10 MiB; HEIC/HEIF até 15 MiB; PDF até 20 MiB. O servidor valida a assinatura. HEIC/HEIF são convertidos por `heic-convert` para gerar a prévia; documentos e comprovantes mantêm o original. Fotos de referência (`kind=foto_referencia`) são substituídas pela versão compactada WebP. Uma imagem inválida ou não conversível retorna erro; não é salva uma falsa prévia. Uploads não têm URL pública. Exclusão lógica de anexo mantém original/prévia no armazenamento e continua contando os bytes utilizados.

## Backup consistente

Escolha uma janela de manutenção e pare os processos da API antes da cópia; mantenha o PostgreSQL funcionando. Isso evita combinar metadados e arquivos de momentos diferentes. Faça backup do banco **e** de todo `UPLOAD_DIR`, incluindo arquivos logicamente excluídos. Os exemplos usam os nomes padrão; ajuste usuário, banco e diretório se os alterou.

O dump binário é criado dentro do container e copiado pelo Docker. Não use `>` ou pipelines PowerShell para transferir seu conteúdo binário.

```powershell
$backupDir = Join-Path '.data/backups' (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $backupDir -ErrorAction Stop | Out-Null
$containerId = docker compose ps -q postgres
if (-not $containerId) { throw 'Container PostgreSQL não encontrado.' }

docker compose exec -T postgres pg_dump -U meus15 -d meus15 -Fc -f /tmp/meus15.dump
if ($LASTEXITCODE -ne 0) { throw 'Falha no dump; backup incompleto.' }
docker cp "${containerId}:/tmp/meus15.dump" (Join-Path $backupDir 'meus15.dump')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar o dump; backup incompleto.' }
Copy-Item -LiteralPath '.data/uploads' -Destination (Join-Path $backupDir 'uploads') -Recurse -ErrorAction Stop
Get-FileHash -LiteralPath (Join-Path $backupDir 'meus15.dump') -Algorithm SHA256
```

Anote data, revisão do código e configurações de caminho. Guarde o conjunto em armazenamento externo protegido, com acesso restrito; credenciais precisam de guarda segura separada. A cópia em `.data/backups` sozinha não protege contra perda do disco. Reinicie a API quando terminar a cópia coerente.

## Ensaio de restauração

Use um banco novo de verificação, sem apagar ou sobrescrever o original. Defina `$backupDir` para o conjunto desejado. Se `meus15_restore_verify` já existir, escolha outro nome novo em todos os comandos; não reutilize um banco com dados.

```powershell
$backupDir = '.data/backups/AAAAmmdd-HHmmss'
$containerId = docker compose ps -q postgres
if (-not $containerId) { throw 'Container PostgreSQL não encontrado.' }
docker compose exec -T postgres createdb -U meus15 meus15_restore_verify
if ($LASTEXITCODE -ne 0) { throw 'É necessário um banco novo e vazio.' }
docker cp (Join-Path $backupDir 'meus15.dump') "${containerId}:/tmp/meus15-restore.dump"
if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar o dump.' }
docker compose exec -T postgres pg_restore -U meus15 -d meus15_restore_verify --no-owner --no-privileges --single-transaction --exit-on-error /tmp/meus15-restore.dump
if ($LASTEXITCODE -ne 0) { throw 'Falha na restauração de verificação.' }

New-Item -ItemType Directory -Path '.data/restore-verify' -ErrorAction Stop | Out-Null
Copy-Item -LiteralPath (Join-Path $backupDir 'uploads') -Destination '.data/restore-verify/uploads' -Recurse -ErrorAction Stop
docker compose exec -T postgres psql -U meus15 -d meus15_restore_verify -v ON_ERROR_STOP=1 -c 'SELECT count(*) AS usuarios FROM users; SELECT count(*) AS itens FROM items; SELECT count(*) AS anexos FROM attachments;'
```

Com a API habitual parada, use um terminal separado para apontar temporariamente `DATABASE_URL` ao banco de verificação e `UPLOAD_DIR` a `.data/restore-verify/uploads`; mantenha o `.env` original. Inicie a aplicação, entre com a conta restaurada e confira totais, histórico e abertura/download de documentos. Compare também o número e os tamanhos dos arquivos com o conjunto copiado. Feche esse terminal ao terminar para descartar as variáveis temporárias.

Os comandos acima são o procedimento de recuperação; não constituem declaração de restauração já executada. Registre o resultado e a data de cada ensaio antes de considerar um backup validado.
