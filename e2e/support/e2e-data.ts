// Os dados `E2E-` do ponta a ponta (P11) e as datas fixas dos testes. Cadastrados pelo projeto `api-dados`, numa stack que
// começa vazia (`e2e/compose.yml`, sem volume).
//
// Todas as comparações usam `FIXED_DATE`: uma data no passado com cotação de CDI e de IPCA conhecidas. A data padrão
// (hoje) muda com as cotações importadas e só é testada em T-167. Nenhum valor de dinheiro esperado está escrito
// aqui: os testes pedem os números à API.

/** Uma terça-feira útil, com CDI e IPCA publicados. */
export const FIXED_DATE = '2026-09-01';
/** Depósito da W4, depois de `FIXED_DATE` e em dia útil com CDI, para não mudar as leituras da W3. */
export const W4_DEPOSIT_DATE = '2026-11-03';
/** Outra data no passado, para mudar a data no Detalhe (J-02). */
export const OTHER_DATE = '2026-03-02';
/** Antes do primeiro depósito do CDB (2025-02-03), depois da emissão: nenhum depósito na data. */
export const BEFORE_DEPOSITS_DATE = '2025-01-15';
/** No futuro, antes de qualquer vencimento: a API devolve `isProjected` verdadeiro. */
export const FUTURE_DATE = '2031-03-03';

export const E2E_PREFIX = 'E2E-';

export interface SeedAsset {
  name: string;
  issuer: string;
  assetType: 'Cdb' | 'Lci' | 'Lca' | 'TreasuryBond';
  indexType: 'Cdi' | 'Ipca' | 'PreFixed';
  rate: number;
  issueDate: string;
  maturityDate: string;
  deposits: { investedAmount: number; applicationDate: string }[];
}

export const CDB_NAME = `${E2E_PREFIX}CDB 100% CDI`;
export const LCI_NAME = `${E2E_PREFIX}LCI 90% CDI`;
export const TESOURO_NAME = `${E2E_PREFIX}Tesouro IPCA+ 6%`;
/** Um CDB com um depósito de sete dígitos (R$ 1.234.567,89): o pior caso de largura da tabela "Seus depósitos" (QA-W3-04). */
export const SEVEN_DIGITS_NAME = `${E2E_PREFIX}CDB sete dígitos`;
export const J01_ASSET_NAME = `${E2E_PREFIX}J01 CDB 100% CDI`;
export const FIREFOX_ASSET_NAME = `${E2E_PREFIX}Firefox LCA 95% CDI`;

/** O investimento do J-01, como o formulário o cadastra. */
export const J01_SEED: SeedAsset = {
  name: J01_ASSET_NAME,
  issuer: 'Banco E2E',
  assetType: 'Cdb',
  indexType: 'Cdi',
  rate: 100,
  issueDate: '2026-10-01',
  maturityDate: '2030-10-01',
  deposits: [{ investedAmount: 1000, applicationDate: W4_DEPOSIT_DATE }],
};

/**
 * O CDB tem dois depósitos: o antigo já está na última faixa de IR e o recente está no IOF em `FIXED_DATE` (29 dias),
 * o que faz a tela mostrar a linha e a dica do IOF. A LCI não tem Imposto de Renda. O Tesouro IPCA+ está antes do
 * vencimento (asterisco e nota, CA-17). O CDB de sete dígitos só existe para provar a largura da tabela (QA-W3-04).
 */
export const SEED_ASSETS: readonly SeedAsset[] = [
  {
    name: CDB_NAME,
    issuer: 'Banco E2E',
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 100,
    issueDate: '2025-01-02',
    maturityDate: '2035-01-02',
    deposits: [
      { investedAmount: 1000, applicationDate: '2025-02-03' },
      { investedAmount: 500, applicationDate: '2026-08-03' },
    ],
  },
  {
    name: LCI_NAME,
    issuer: 'Banco E2E',
    assetType: 'Lci',
    indexType: 'Cdi',
    rate: 90,
    issueDate: '2025-06-02',
    maturityDate: '2033-06-02',
    deposits: [{ investedAmount: 2000, applicationDate: '2025-07-01' }],
  },
  {
    name: TESOURO_NAME,
    issuer: 'Tesouro Nacional',
    assetType: 'TreasuryBond',
    indexType: 'Ipca',
    rate: 6,
    issueDate: '2025-03-03',
    maturityDate: '2040-05-15',
    deposits: [{ investedAmount: 3000, applicationDate: '2025-04-01' }],
  },
  {
    name: SEVEN_DIGITS_NAME,
    issuer: 'Banco E2E',
    assetType: 'Cdb',
    indexType: 'Cdi',
    rate: 100,
    issueDate: '2025-01-02',
    maturityDate: '2035-01-02',
    deposits: [{ investedAmount: 1234567.89, applicationDate: '2025-02-03' }],
  },
];
