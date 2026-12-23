// Baixa o snapshot do OpenAPI da API para openapi/renda-fixa-api.json. Uso manual, quando a API mudar.
//
// O snapshot deve sair da imagem do SHA fixado nos Composes (`node scripts/api-sha.mjs`), e não da API que está no ar na
// máquina do Matheus (porta 8080), que é construída localmente e pode ser de outro commit. Num contêiner avulso:
//
//   docker run -d --rm --name w7-swagger -p 127.0.0.1:18081:8080 -e ASPNETCORE_ENVIRONMENT=Development \
//     -e IndexRatesImport__Enabled=false -e "ConnectionStrings__DefaultConnection=Host=localhost;Database=x;Username=x;Password=x" \
//     ghcr.io/matheuscardosolazzarini/renda-fixa-api:<sha>
//   npm run api:snapshot -- http://127.0.0.1:18081/swagger/v1/swagger.json
//   docker stop w7-swagger
//
// Sem argumento, baixa de http://localhost:8080/swagger/v1/swagger.json (exige a API no ar em Development).
// Só módulos nativos do Node.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const url = process.argv[2] ?? 'http://localhost:8080/swagger/v1/swagger.json';
const outputPath = fileURLToPath(new URL('../openapi/renda-fixa-api.json', import.meta.url));

const response = await fetch(url).catch((error) => {
  throw new Error(`Não foi possível baixar ${url}. A API está no ar? (${error.message})`, { cause: error });
});
if (!response.ok) {
  throw new Error(`A API respondeu ${response.status} em ${url}. O Swagger só existe em Development.`);
}

const body = JSON.parse(await response.text());
await writeFile(outputPath, `${JSON.stringify(body, null, 2)}\n`, { encoding: 'utf8' });
console.log(`Snapshot gravado em ${outputPath}`);
