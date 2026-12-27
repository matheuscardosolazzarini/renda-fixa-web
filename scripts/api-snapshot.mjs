// Baixa um snapshot do OpenAPI para openapi/. Uso manual, quando um dos dois contratos mudar:
//
//   npm run api:snapshot -- [endereço] [destino]
//
// Sem destino, grava openapi/renda-fixa-api.json. O destino é contado a partir da raiz do repositório.
//
// O snapshot deve sair da imagem do SHA fixado nos Composes (`node scripts/api-sha.mjs` para o da API), e não do que está
// no ar na máquina do Matheus (portas 8080 e 8082), que é construído localmente e pode ser de outro commit. Cada um sai de
// um contêiner avulso, só em 127.0.0.1, que o --rm apaga. Nenhum precisa de banco no ar para servir o documento.
//
// API:
//
//   docker run -d --rm --name w8-swagger -p 127.0.0.1:18081:8080 -e ASPNETCORE_ENVIRONMENT=Development \
//     -e IndexRatesImport__Enabled=false -e Auth__JwksUrl=http://localhost:8080/.well-known/jwks.json \
//     -e "ConnectionStrings__DefaultConnection=Host=localhost;Database=x;Username=x;Password=x" \
//     ghcr.io/matheuscardosolazzarini/renda-fixa-api:<sha>
//   npm run api:snapshot -- http://127.0.0.1:18081/swagger/v1/swagger.json
//   docker stop w8-swagger
//
// Login (a chave de assinatura é gerada dentro do contêiner e some com ele):
//
//   docker run -d --rm --name w8-auth-openapi -p 127.0.0.1:18083:8080 -e ASPNETCORE_ENVIRONMENT=Development \
//     -e "ConnectionStrings__DefaultConnection=Host=localhost;Database=x;Username=x;Password=x" \
//     -e SigningKey__Path=/tmp/signing-key.pem -e SigningKey__GenerateIfMissing=true \
//     ghcr.io/matheuscardosolazzarini/renda-fixa-auth:<sha>
//   npm run api:snapshot -- http://127.0.0.1:18083/openapi/v1.json openapi/renda-fixa-auth.json
//   docker stop w8-auth-openapi
//
// No Git Bash, ponha MSYS_NO_PATHCONV=1 antes do segundo `docker run`, senão o caminho da chave é trocado.
// Depois, `npm run api:types`.
//
// Sem argumento, baixa de http://localhost:8080/swagger/v1/swagger.json (exige a API no ar em Development).
// Só módulos nativos do Node.
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_URL = 'http://localhost:8080/swagger/v1/swagger.json';
const DEFAULT_DESTINATION = 'openapi/renda-fixa-api.json';

/** O endereço e o caminho absoluto do destino, a partir dos argumentos da linha de comando. */
export function readSnapshotArgs([url = DEFAULT_URL, destination = DEFAULT_DESTINATION]) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  return { url, outputPath: resolve(root, destination) };
}

async function main() {
  const { url, outputPath } = readSnapshotArgs(process.argv.slice(2));

  const response = await fetch(url).catch((error) => {
    throw new Error(`Não foi possível baixar ${url}. O contêiner está no ar? (${error.message})`, { cause: error });
  });
  if (!response.ok) {
    throw new Error(`O serviço respondeu ${response.status} em ${url}. O OpenAPI só existe em Development.`);
  }

  const body = JSON.parse(await response.text());
  await writeFile(outputPath, `${JSON.stringify(body, null, 2)}\n`, { encoding: 'utf8' });
  console.log(`Snapshot gravado em ${outputPath}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
