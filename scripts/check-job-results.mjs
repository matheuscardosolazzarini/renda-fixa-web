// A regra do job final do CI, "Build e testes", o check que o ruleset da main exige (D-16): só passa se todos os jobs de
// que ele depende terminaram em `success`. O GitHub aceita um check exigido pulado como aprovado, então `skipped` e
// `cancelled` reprovam como `failure`, e também qualquer valor desconhecido ou uma lista vazia.
//
// Uso: NEEDS='${{ toJSON(needs) }}' node scripts/check-job-results.mjs. Só módulos nativos do Node: roda sem `npm ci`.
let jobs;
try {
  jobs = Object.entries(JSON.parse(process.env.NEEDS ?? '') ?? {});
} catch {
  jobs = [];
}

if (jobs.length === 0) {
  console.log('::error::Não recebi o resultado de nenhum job em NEEDS.');
  process.exit(1);
}

for (const [name, job] of jobs) {
  console.log(`${name}: ${job?.result || 'sem resultado'}`);
}
const bad = jobs.filter(([, job]) => job?.result !== 'success');
if (bad.length > 0) {
  const list = bad.map(([name, job]) => `${name} (${job?.result || 'sem resultado'})`).join(', ');
  console.log(`::error::Estes jobs não terminaram em success: ${list}`);
  process.exit(1);
}
