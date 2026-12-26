// Testes das stacks do Compose (W8, P2; T-349, T-350, T-351 e T-353): portas publicadas, rede do `web`, IP confiável e o
// projeto que cada script usa. Os Composes são lidos como texto, sem dependência nova: aqui não se chama o Docker. Rodam
// com `node --test` (`npm run test:scripts`).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { devStackArgs } from './dev-stack.mjs';
import { appUrl, STACKS, testStackEnv } from './stacks.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...parts) => readFileSync(join(ROOT, ...parts), 'utf8').replaceAll('\r\n', '\n');

// A tabela da spec (SPEC-W8-EXECUCAO, P2). `rende` é o projeto de quem usa o app: nenhum script mexe nele.
const SPEC_TABLE = {
  rende: ['10.213.98.0/28', '10.213.98.0/29', '10.213.98.10'],
  'rende-smoke': ['10.213.98.16/28', '10.213.98.16/29', '10.213.98.26'],
  'rende-e2e': ['10.213.98.32/28', '10.213.98.32/29', '10.213.98.42'],
  'rende-e2e-rnf05': ['10.213.98.48/28', '10.213.98.48/29', '10.213.98.58'],
  'rende-dev': ['10.213.98.64/28', '10.213.98.64/29', '10.213.98.74'],
};
const TEST_PROJECTS = ['rende-smoke', 'rende-e2e', 'rende-e2e-rnf05', 'rende-dev'];

/** O arquivo de Compose que cada projeto usa, e as variáveis que ele recebe (nenhuma, para quem só usa o app). */
const PROJECTS = [
  { project: 'rende', file: ['docker-compose.yml'], env: () => ({}) },
  { project: 'rende-smoke', file: ['docker-compose.yml'], env: () => testStackEnv('rende-smoke') },
  { project: 'rende-e2e', file: ['e2e', 'compose.yml'], env: () => testStackEnv('rende-e2e') },
  { project: 'rende-e2e-rnf05', file: ['e2e', 'compose.yml'], env: () => testStackEnv('rende-e2e-rnf05') },
  { project: 'rende-dev', file: ['e2e', 'compose.yml'], env: () => testStackEnv('rende-dev') },
];
const COMPOSE_FILES = [['docker-compose.yml'], ['e2e', 'compose.yml']];

/** Um compose sem os comentários e, com `env`, com as variáveis trocadas como o Compose troca. */
function compose(file, env = {}) {
  let text = read(...file).replace(/^\s*#.*$/gm, '');
  let previous;
  do {
    previous = text;
    // De dentro para fora, para o padrão com outra variável dentro.
    text = text.replace(/(?<!\$)\$\{(\w+)(:?-)([^${}]*)\}/g, (_, name, operator, fallback) => {
      const value = env[name];
      const missing = operator === ':-' ? !value : value === undefined;
      return missing ? fallback : value;
    });
  } while (text !== previous);
  return text.replaceAll('$$', '$');
}

/** Os blocos de um nível dentro de uma seção de topo (`services:`, `networks:`), pelo nome. */
function blocks(text, section) {
  const body = new RegExp(`^${section}:\\n((?:(?: .*)?\\n)*)`, 'm').exec(`${text}\n`)?.[1] ?? '';
  return new Map(
    [...body.matchAll(/^ {2}([\w-]+):\n((?:(?: {4,}.*)?\n)*)/gm)].map(([, name, content]) => [name, content]),
  );
}

/** Os itens de uma lista ou as chaves de um mapa dentro de um serviço (`ports`, `networks`, `volumes`). */
function entries(service, key) {
  const match = new RegExp(`^ {4}${key}:(.*)\\n((?:(?: {6,}.*)?\\n)*)`, 'm').exec(service);
  if (match === null) {
    return [];
  }
  const inline = match[1].trim();
  if (inline !== '') {
    return inline
      .replace(/^\[|\]$/g, '')
      .split(',')
      .map((item) => item.trim().replace(/^['"]|['"]$/g, ''));
  }
  return match[2]
    .split('\n')
    .filter((line) => /^ {6}[^ ]/.test(line))
    .map((line) =>
      line
        .trim()
        .replace(/^- /, '')
        .replace(/:$/, '')
        .replace(/^['"]|['"]$/g, ''),
    );
}

/** As variáveis de `environment` de um serviço. */
function environment(service) {
  const body = /^ {4}environment:\n((?:(?: {6,}.*)?\n)*)/m.exec(service)?.[1] ?? '';
  return Object.fromEntries(
    [...body.matchAll(/^ {6}([\w]+): (.*)$/gm)].map(([, name, value]) => [name, value.replace(/^'(.*)'$/, '$1')]),
  );
}

/** Sem `networks`, o serviço fica só na rede `default`. */
function networksOf(service) {
  const found = entries(service, 'networks');
  return found.length === 0 ? ['default'] : found.sort();
}

function toNumber(ip) {
  return ip.split('.').reduce((total, part) => total * 256 + Number(part), 0);
}

/** O primeiro e o último endereço de uma rede CIDR. */
function range(cidr) {
  const [ip, bits] = cidr.split('/');
  const size = 2 ** (32 - Number(bits));
  const start = toNumber(ip);
  assert.equal(start % size, 0, `${cidr} não é o endereço de uma rede.`);
  return [start, start + size - 1];
}

describe('portas publicadas (T-349)', () => {
  for (const file of COMPOSE_FILES) {
    it(`no ${file.join('/')}, só o web publica porta, e só no loopback`, () => {
      const services = blocks(compose(file), 'services');

      const published = [...services].filter(([, service]) => entries(service, 'ports').length > 0);

      assert.deepEqual(
        published.map(([name]) => name),
        ['web'],
      );
      const ports = entries(published[0][1], 'ports');
      assert.equal(ports.length, 1);
      assert.match(ports[0], /^127\.0\.0\.1:\d+:8080$/);
    });
  }

  it('nenhum Compose usa a rede da máquina', () => {
    for (const file of COMPOSE_FILES) {
      assert.doesNotMatch(compose(file), /network_mode/);
    }
  });
});

describe('IP confiável da API e do login (T-350)', () => {
  for (const { project, file, env } of PROJECTS) {
    it(`no projeto ${project}, é o IP do web com /32, na API e no login`, () => {
      const [subnet, ipRange, webIp] = SPEC_TABLE[project];
      const text = compose(file, env());
      const services = blocks(text, 'services');

      for (const name of ['api', 'auth']) {
        const variables = environment(services.get(name));
        const known = Object.entries(variables).filter(([key]) => key.startsWith('ForwardedHeaders__'));
        assert.deepEqual(known, [['ForwardedHeaders__KnownNetworks__0', `${webIp}/32`]], name);
      }
      assert.match(services.get('web'), new RegExp(`ipv4_address: ${webIp.replaceAll('.', '\\.')}$`, 'm'));
      const borda = blocks(text, 'networks').get('borda') ?? '';
      assert.match(borda, new RegExp(`- subnet: ${subnet.replaceAll('.', '\\.')}$`, 'm'));
      assert.match(borda, new RegExp(`ip_range: ${ipRange.replaceAll('.', '\\.')}$`, 'm'));
    });
  }
});

describe('quem alcança o quê (T-351)', () => {
  for (const file of COMPOSE_FILES) {
    it(`no ${file.join('/')}, o web não está na rede dos bancos`, () => {
      const services = blocks(compose(file), 'services');

      const networks = Object.fromEntries([...services].map(([name, service]) => [name, networksOf(service)]));

      assert.deepEqual(networks, {
        db: ['default'],
        migrator: ['default'],
        api: ['borda', 'default'],
        'auth-db': ['default'],
        'auth-migrator': ['default'],
        auth: ['borda', 'default'],
        web: ['borda'],
      });
    });

    it(`no ${file.join('/')}, a API lê as chaves do login, e cada banco tem o seu serviço`, () => {
      const services = blocks(compose(file), 'services');

      assert.equal(environment(services.get('api')).Auth__JwksUrl, 'http://auth:8080/.well-known/jwks.json');
      assert.match(environment(services.get('auth')).ConnectionStrings__DefaultConnection, /^Host=auth-db;/);
      assert.match(services.get('auth-migrator'), /^ {4}platform: linux\/amd64$/m);
    });
  }

  const dockerfile = () => read('Dockerfile');
  const web = () => blocks(compose(['e2e', 'compose.yml']), 'services').get('web');
  const finalStage = () =>
    dockerfile()
      .split(/^FROM /m)
      .at(-1);

  it('o web do ponta a ponta usa a imagem base e o usuário do Dockerfile', () => {
    const image = /^(\S+)/.exec(finalStage())[1];
    const user = /^USER (\S+)$/m.exec(finalStage())[1];

    assert.match(web(), new RegExp(`^ {4}image: ${image}$`, 'm'));
    assert.match(web(), new RegExp(`^ {4}user: ${user}$`, 'm'));
  });

  it('o web do ponta a ponta tem as mesmas variáveis do Dockerfile', () => {
    const block = /^ENV ((?:.*\\\n)*.*)$/m.exec(finalStage().replaceAll('\r', ''))[1];
    const expected = Object.fromEntries(
      [...block.matchAll(/(\w+)=('[^']*'|[^\s\\]+)/g)].map(([, name, value]) => [
        name,
        value.replace(/^'(.*)'$/, '$1'),
      ]),
    );

    const found = environment(web());

    assert.equal(expected.RENDE_AUTH_URL, 'http://auth:8080');
    assert.match(expected.NGINX_ENVSUBST_FILTER, /\bRENDE_AUTH_URL\b/);
    assert.deepEqual(found, expected);
  });

  it('o web do ponta a ponta monta a configuração e o build do repositório, só para leitura', () => {
    assert.deepEqual(entries(web(), 'volumes'), [
      './nginx/nginx.conf:/etc/nginx/nginx.conf:ro',
      './nginx/default.conf.template:/etc/nginx/templates/default.conf.template:ro',
      './dist/renda-fixa-web/browser:/usr/share/nginx/html:ro',
    ]);
  });

  it('a stack do ponta a ponta não tem volume nomeado: cada subida começa vazia', () => {
    const text = compose(['e2e', 'compose.yml']);

    assert.doesNotMatch(text, /^volumes:/m);
  });

  it('o Compose de quem usa guarda o banco do login e a chave de assinatura em volumes', () => {
    const services = blocks(compose(['docker-compose.yml']), 'services');

    assert.deepEqual(entries(services.get('auth-db'), 'volumes'), ['auth-db-data:/var/lib/postgresql/data']);
    assert.deepEqual(entries(services.get('auth'), 'volumes'), ['auth-signing-key:/var/lib/rende-auth']);
  });

  it('o login do Compose de quem usa fica com os limites padrão dele', () => {
    const services = blocks(compose(['docker-compose.yml']), 'services');

    const variables = environment(services.get('auth'));

    assert.equal(variables.RateLimiting__LoginsPerMinute, '10');
    assert.equal(variables.RateLimiting__RegistrationsPerMinute, '5');
    assert.equal(variables.RateLimiting__RequestsPerMinute, '120');
  });
});

describe('redes dos cinco projetos (T-353)', () => {
  it('a tabela dos scripts é a da spec', () => {
    const table = Object.fromEntries(
      Object.entries(STACKS).map(([project, { subnet, ipRange, webIp }]) => [project, [subnet, ipRange, webIp]]),
    );

    assert.deepEqual(table, SPEC_TABLE);
  });

  it('as sub-redes não se sobrepõem', () => {
    const ranges = Object.values(STACKS)
      .map(({ subnet }) => range(subnet))
      .sort(([a], [b]) => a - b);

    ranges.slice(1).forEach(([start], index) => {
      assert.ok(start > ranges[index][1], 'Duas sub-redes se sobrepõem.');
    });
  });

  for (const [project, { subnet, ipRange, webIp }] of Object.entries(STACKS)) {
    it(`no projeto ${project}, o IP do web está na sub-rede e fora do ip_range`, () => {
      const [subnetStart, subnetEnd] = range(subnet);
      const [poolStart, poolEnd] = range(ipRange);
      const ip = toNumber(webIp);

      assert.ok(poolStart >= subnetStart && poolEnd <= subnetEnd, 'O ip_range sai da sub-rede.');
      assert.ok(ip > subnetStart && ip < subnetEnd, 'O IP do web sai da sub-rede.');
      assert.ok(ip < poolStart || ip > poolEnd, 'O Docker poderia dar o IP do web a outro contêiner.');
    });
  }
});

describe('portas e variáveis de cada projeto (T-353)', () => {
  it('cada stack atende numa porta, e só as duas do ponta a ponta dividem a 18080', () => {
    const ports = Object.fromEntries(Object.entries(STACKS).map(([project, { port }]) => [project, port]));

    assert.deepEqual(ports, {
      rende: 8090,
      'rende-smoke': 18090,
      'rende-e2e': 18080,
      'rende-e2e-rnf05': 18080,
      'rende-dev': 18082,
    });
    assert.equal(appUrl('rende-dev'), 'http://127.0.0.1:18082');
  });

  it('os scripts recebem as quatro variáveis do projeto', () => {
    assert.deepEqual(testStackEnv('rende-dev'), {
      RENDE_SUBNET: '10.213.98.64/28',
      RENDE_IP_RANGE: '10.213.98.64/29',
      RENDE_WEB_IP: '10.213.98.74',
      RENDE_WEB_PORT: '18082',
    });
  });

  it('nenhum script recebe variáveis para o projeto de quem usa o app', () => {
    for (const project of ['rende', 'rende-auth', 'renda-fixa-api', 'toString']) {
      assert.throws(() => testStackEnv(project), /projeto de teste/, project);
    }
  });
});

describe('os scripts só mexem em projeto de teste', () => {
  const scripts = readdirSync(join(ROOT, 'scripts')).filter(
    (name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs'),
  );
  /** Os scripts que chamam o `docker compose`. Um novo precisa entrar aqui, com o projeto que ele usa. */
  const CALLERS = ['dev-stack.mjs', 'e2e-api.mjs', 'smoke.mjs'];

  it('só os scripts conhecidos chamam o docker compose', () => {
    const found = scripts.filter((name) => /'compose',/.test(read('scripts', name)));

    assert.deepEqual(found.sort(), CALLERS);
  });

  for (const name of CALLERS) {
    it(`o ${name} passa -p e as variáveis do projeto`, () => {
      // Sem os comentários, que falam do projeto `rende`.
      const text = read('scripts', name).replace(/^\s*(\/\/|\/?\*).*$/gm, '');

      assert.match(text, /'-p',\s*\w+/);
      assert.match(text, /testStackEnv\(/);
      assert.doesNotMatch(text, /['"`]rende['"`]/);
    });
  }

  for (const action of ['up', 'down']) {
    it(`o dev:stack (${action}) fixa -p rende-dev`, () => {
      const args = devStackArgs(action);

      assert.equal(args[0], 'compose');
      assert.equal(args.filter((arg) => arg === '-p').length, 1);
      assert.equal(args[args.indexOf('-p') + 1], 'rende-dev');
      assert.deepEqual(
        args.filter((_, index) => args[index - 1] === '-f').map((file) => file.replaceAll('\\', '/').split('/e2e/')[1]),
        ['compose.yml', 'compose.sgs.yml'],
      );
      assert.deepEqual(
        args.slice(args.indexOf('-p') + 2),
        action === 'up' ? ['up', '-d'] : ['down', '-v', '--remove-orphans'],
      );
    });
  }

  // Sem isto, o primeiro teste que cria conta pode chegar antes de o login escutar e receber 502 (o `api-pronta` só espera
  // a API).
  for (const [name, firstUse] of [
    ['e2e-api.mjs', 'playwrightCli,'],
    ['smoke.mjs', "playwright('--project=imagem')"],
  ]) {
    it(`o ${name} espera a API e o login entre o up e os testes`, () => {
      const text = read('scripts', name);

      const up = text.indexOf("mustCompose('up', '-d');");
      const wait = text.indexOf('await waitForApiAndAuth(', up);

      assert.ok(up > 0, 'não achei o up');
      assert.ok(wait > up, 'não espera a API e o login depois do up');
      assert.ok(wait < text.indexOf(firstUse, up), 'espera só depois de começar os testes');
    });
  }

  it('o dev:stack recusa outra ação', () => {
    assert.throws(() => devStackArgs('restart'), /up.*down/);
  });

  it('o package.json chama o dev-stack.mjs, sem docker compose direto', () => {
    const { scripts: npm } = JSON.parse(read('package.json'));

    assert.equal(npm['dev:stack'], 'node scripts/dev-stack.mjs');
    assert.equal(npm['dev:stack:down'], 'node scripts/dev-stack.mjs down');
    for (const [name, command] of Object.entries(npm)) {
      assert.doesNotMatch(command, /docker[ -]compose/, name);
    }
  });

  it('todo docker compose dos workflows leva um -p de teste', () => {
    for (const workflow of readdirSync(join(ROOT, '.github', 'workflows'))) {
      const commands = read('.github', 'workflows', workflow).match(/docker compose .*/g) ?? [];
      for (const command of commands.filter((line) => !line.startsWith('docker compose `'))) {
        const project = /\s-p (\S+)/.exec(command)?.[1];
        assert.ok(TEST_PROJECTS.includes(project), `${workflow}: ${command}`);
      }
    }
  });
});

describe('proxy do ng serve (decisão 10)', () => {
  const proxy = (name) => JSON.parse(read(name));

  it('o padrão manda tudo para a stack de desenvolvimento', () => {
    const targets = Object.entries(proxy('proxy.conf.json')).map(([path, { target }]) => [path, target]);

    assert.deepEqual(targets, [
      ['/api', 'http://127.0.0.1:18082'],
      ['/health', 'http://127.0.0.1:18082'],
    ]);
  });

  // A ordem importa: o servidor de desenvolvimento usa o primeiro prefixo que casa.
  it('o segundo proxy aponta para a API e o login do Compose da API, com o login primeiro', () => {
    const targets = Object.entries(proxy('proxy.api-local.conf.json')).map(([path, { target }]) => [path, target]);

    assert.deepEqual(targets, [
      ['/api/auth', 'http://127.0.0.1:8082'],
      ['/api', 'http://127.0.0.1:8080'],
      ['/health', 'http://127.0.0.1:8080'],
    ]);
  });
});
