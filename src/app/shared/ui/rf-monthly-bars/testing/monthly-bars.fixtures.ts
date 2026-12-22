import type { MonthlyBar } from '../rf-monthly-bars';

// Os valores são os de `GET /api/indexes/{Cdi|Ipca}/monthly?from=2025-12-15&to=2026-12-15` (API local de 15/12/2026), na
// forma de `MonthlyBar` que a feature vai montar a partir do contrato (D-03: `shared` não importa `api`).

/** CDI de 15/12/2025 a 15/12/2026: 13 meses, o primeiro e o último contados só em parte. */
export const CDI_13_MONTHS: readonly MonthlyBar[] = [
  { month: '2025-12-01', value: 0.663582, partial: true, from: '2025-12-15', to: '2026-01-01' },
  { month: '2026-01-01', value: 1.164156, partial: false, from: '2026-01-01', to: '2026-02-01' },
  { month: '2026-02-01', value: 0.997022, partial: false, from: '2026-02-01', to: '2026-03-01' },
  { month: '2026-03-01', value: 1.212054, partial: false, from: '2026-03-01', to: '2026-04-01' },
  { month: '2026-04-01', value: 1.090058, partial: false, from: '2026-04-01', to: '2026-05-01' },
  { month: '2026-05-01', value: 1.073435, partial: false, from: '2026-05-01', to: '2026-06-01' },
  { month: '2026-06-01', value: 1.119504, partial: false, from: '2026-06-01', to: '2026-07-01' },
  { month: '2026-07-01', value: 1.21522, partial: false, from: '2026-07-01', to: '2026-08-01' },
  { month: '2026-08-01', value: 1.093123, partial: false, from: '2026-08-01', to: '2026-09-01' },
  { month: '2026-09-01', value: 1.081673, partial: false, from: '2026-09-01', to: '2026-10-01' },
  { month: '2026-10-01', value: 1.071982, partial: false, from: '2026-10-01', to: '2026-11-01' },
  { month: '2026-11-01', value: 0.969396, partial: false, from: '2026-11-01', to: '2026-12-01' },
  { month: '2026-12-01', value: 0.509042, partial: true, from: '2026-12-01', to: '2026-12-15' },
];

/** IPCA de dezembro de 2025 a novembro de 2026: 12 meses publicados, agosto com deflação. */
export const IPCA_12_MONTHS: readonly MonthlyBar[] = [
  { month: '2025-12-01', value: 0.33, partial: false, from: '2025-12-15', to: '2025-12-31' },
  { month: '2026-01-01', value: 0.33, partial: false, from: '2026-01-01', to: '2026-01-31' },
  { month: '2026-02-01', value: 0.7, partial: false, from: '2026-02-01', to: '2026-02-28' },
  { month: '2026-03-01', value: 0.88, partial: false, from: '2026-03-01', to: '2026-03-31' },
  { month: '2026-04-01', value: 0.67, partial: false, from: '2026-04-01', to: '2026-04-30' },
  { month: '2026-05-01', value: 0.58, partial: false, from: '2026-05-01', to: '2026-05-31' },
  { month: '2026-06-01', value: 0.16, partial: false, from: '2026-06-01', to: '2026-06-30' },
  { month: '2026-07-01', value: 0.07, partial: false, from: '2026-07-01', to: '2026-07-31' },
  { month: '2026-08-01', value: -0.32, partial: false, from: '2026-08-01', to: '2026-08-31' },
  { month: '2026-09-01', value: 0.82, partial: false, from: '2026-09-01', to: '2026-09-30' },
  { month: '2026-10-01', value: 0.14, partial: false, from: '2026-10-01', to: '2026-10-31' },
  { month: '2026-11-01', value: 0.36, partial: false, from: '2026-11-01', to: '2026-11-30' },
];

const PATTERN = [0.86, 0.94, 0.82, 0.9, 1.02, 0.96, 1.08, 1.12, 0.99, 1.05, 0.92, 1.16] as const;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * `count` meses seguidos a partir de `startYear`-01, com valores ilustrativos que repetem um padrão (não são de nenhum
 * indicador): servem às histórias e aos testes de leiaute, que só precisam de muitos meses de valores plausíveis.
 */
export function illustrativeMonths(startYear: number, count: number): MonthlyBar[] {
  return Array.from({ length: count }, (_unused, index) => {
    const year = startYear + Math.floor(index / 12);
    const month = (index % 12) + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    return {
      month: `${String(year)}-${pad(month)}-01`,
      value: PATTERN[(index + Math.floor(index / 12)) % PATTERN.length],
      partial: false,
      from: `${String(year)}-${pad(month)}-01`,
      to: `${String(nextYear)}-${pad(nextMonth)}-01`,
    };
  });
}

/** Os mesmos 13 meses do CDI, todos em 0,00%. */
export const ALL_ZERO: readonly MonthlyBar[] = CDI_13_MONTHS.map((bar) => ({ ...bar, value: 0 }));
