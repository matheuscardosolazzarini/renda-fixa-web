// A imagem de migração de uma tag que anda, como a `latest` (W6 para a API; W8 também para o login). A migração nunca
// ganha a tag `latest`: só existe como `<sha>-migrator`, e o SHA é o rótulo `org.opencontainers.image.revision` da imagem
// do serviço. Usado pelo `e2e-api.mjs`, no job semanal (`e2e-latest.yml`). Só módulos nativos do Node.
import { spawnSync } from 'node:child_process';

const SHA_PATTERN = /^[0-9a-f]{40}$/;
const REVISION = '{{ index .Image.Config.Labels "org.opencontainers.image.revision" }}';

const SERVICES = [
  {
    label: 'da API',
    service: 'api',
    image: 'ghcr.io/matheuscardosolazzarini/renda-fixa-api',
    tag: 'RENDE_API_TAG',
    migratorTag: 'RENDE_API_MIGRATOR_TAG',
  },
  {
    label: 'do login',
    service: 'auth',
    image: 'ghcr.io/matheuscardosolazzarini/renda-fixa-auth',
    tag: 'RENDE_AUTH_TAG',
    migratorTag: 'RENDE_AUTH_MIGRATOR_TAG',
  },
];

/** Pergunta ao registro, sem baixar a imagem. */
function inspectRevision(reference) {
  return spawnSync('docker', ['buildx', 'imagetools', 'inspect', reference, '--format', REVISION], {
    encoding: 'utf8',
  });
}

/**
 * Para cada `RENDE_*_TAG` que não é um SHA e não traz a migração pronta, descobre o SHA da imagem. Devolve as variáveis da
 * migração, os serviços que o Compose precisa baixar de novo (a tag anda, e a cópia da máquina pode ser de outro commit) e
 * o que dizer na saída. Falha se o registro não responder com um SHA: nunca segue com um valor estranho.
 */
export function resolveMigratorTags(env, inspect = inspectRevision) {
  const resolved = { variables: {}, pull: [], messages: [] };
  for (const { label, service, image, tag, migratorTag } of SERVICES) {
    const version = env[tag];
    if (!version || SHA_PATTERN.test(version) || env[migratorTag]) {
      continue;
    }
    const reference = `${image}:${version}`;
    const answer = inspect(reference);
    const sha = answer.stdout?.trim() ?? '';
    if (answer.status !== 0 || !SHA_PATTERN.test(sha)) {
      const reason = answer.error?.message ?? (answer.stderr?.trim() || `o rótulo veio como ${JSON.stringify(sha)}`);
      throw new Error(
        `Não consegui descobrir o SHA da imagem ${reference} pelo rótulo org.opencontainers.image.revision: ${reason}`,
      );
    }
    resolved.variables[migratorTag] = `${sha}-migrator`;
    resolved.pull.push(service);
    resolved.messages.push(`A imagem ${version} ${label} é do commit ${sha}; a migração usa ${sha}-migrator.`);
  }
  return resolved;
}
