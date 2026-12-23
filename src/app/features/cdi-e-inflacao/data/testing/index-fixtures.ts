import type { components } from '../../../../api/schema';

type IndexAccumulationResponse = components['schemas']['IndexAccumulationResponse'];
type IndexMonthlyVariationResponse = components['schemas']['IndexMonthlyVariationResponse'];
type IndexMonthlyItemResponse = components['schemas']['IndexMonthlyItemResponse'];

// Respostas reais da API local de 15/12/2026 (F15):
// GET /api/indexes/{Cdi|Ipca}/{monthly|accumulated}?from=2025-12-15&to=2026-12-15.

/** `GET /api/indexes/Cdi/accumulated?from=2025-12-15&to=2026-12-15`. */
export function exampleCdiAccumulation(): IndexAccumulationResponse {
  return {
    indexType: 'Cdi',
    from: '2025-12-15',
    to: '2026-12-15',
    effectiveTo: '2026-12-15',
    accumulatedPercentage: 14.100037,
  };
}

/** `GET /api/indexes/Ipca/accumulated?from=2025-12-15&to=2026-12-15` (corte: `effectiveTo` antes do `to`). */
export function exampleIpcaAccumulation(): IndexAccumulationResponse {
  return {
    indexType: 'Ipca',
    from: '2025-12-15',
    to: '2026-12-15',
    effectiveTo: '2026-11-30',
    accumulatedPercentage: 4.81635,
  };
}

function month(
  monthStart: string,
  from: string,
  effectiveTo: string,
  variationPercentage: number,
  isPartial: boolean,
): IndexMonthlyItemResponse {
  return { month: monthStart, from, effectiveTo, variationPercentage, isPartial };
}

/** `GET /api/indexes/Cdi/monthly?from=2025-12-15&to=2026-12-15`: 13 itens, os das pontas parciais. */
export function exampleCdiMonthly(): IndexMonthlyVariationResponse {
  return {
    indexType: 'Cdi',
    from: '2025-12-15',
    to: '2026-12-15',
    effectiveTo: '2026-12-15',
    months: [
      month('2025-12-01', '2025-12-15', '2026-01-01', 0.663582, true),
      month('2026-01-01', '2026-01-01', '2026-02-01', 1.164156, false),
      month('2026-02-01', '2026-02-01', '2026-03-01', 0.997022, false),
      month('2026-03-01', '2026-03-01', '2026-04-01', 1.212054, false),
      month('2026-04-01', '2026-04-01', '2026-05-01', 1.090058, false),
      month('2026-05-01', '2026-05-01', '2026-06-01', 1.073435, false),
      month('2026-06-01', '2026-06-01', '2026-07-01', 1.119504, false),
      month('2026-07-01', '2026-07-01', '2026-08-01', 1.21522, false),
      month('2026-08-01', '2026-08-01', '2026-09-01', 1.093123, false),
      month('2026-09-01', '2026-09-01', '2026-10-01', 1.081673, false),
      month('2026-10-01', '2026-10-01', '2026-11-01', 1.071982, false),
      month('2026-11-01', '2026-11-01', '2026-12-01', 0.969396, false),
      month('2026-12-01', '2026-12-01', '2026-12-15', 0.509042, true),
    ],
  };
}

/** `GET /api/indexes/Ipca/monthly?from=2025-12-15&to=2026-12-15`: 12 meses publicados, com deflação em agosto. */
export function exampleIpcaMonthly(): IndexMonthlyVariationResponse {
  return {
    indexType: 'Ipca',
    from: '2025-12-15',
    to: '2026-12-15',
    effectiveTo: '2026-11-30',
    months: [
      month('2025-12-01', '2025-12-15', '2025-12-31', 0.33, false),
      month('2026-01-01', '2026-01-01', '2026-01-31', 0.33, false),
      month('2026-02-01', '2026-02-01', '2026-02-28', 0.7, false),
      month('2026-03-01', '2026-03-01', '2026-03-31', 0.88, false),
      month('2026-04-01', '2026-04-01', '2026-04-30', 0.67, false),
      month('2026-05-01', '2026-05-01', '2026-05-31', 0.58, false),
      month('2026-06-01', '2026-06-01', '2026-06-30', 0.16, false),
      month('2026-07-01', '2026-07-01', '2026-07-31', 0.07, false),
      month('2026-08-01', '2026-08-01', '2026-08-31', -0.32, false),
      month('2026-09-01', '2026-09-01', '2026-09-30', 0.82, false),
      month('2026-10-01', '2026-10-01', '2026-10-31', 0.14, false),
      month('2026-11-01', '2026-11-01', '2026-11-30', 0.36, false),
    ],
  };
}

/** `GET /api/indexes/Cdi/accumulated?from=2026-01-01&to=2026-12-15` ("Este ano"). */
export function exampleCdiAccumulationThisYear(): IndexAccumulationResponse {
  return {
    indexType: 'Cdi',
    from: '2026-01-01',
    to: '2026-12-15',
    effectiveTo: '2026-12-15',
    accumulatedPercentage: 13.347881,
  };
}

/** `GET /api/indexes/Cdi/monthly?from=2026-01-01&to=2026-12-15` ("Este ano"): os mesmos meses, sem o parcial de dezembro/2025. */
export function exampleCdiMonthlyThisYear(): IndexMonthlyVariationResponse {
  return { ...exampleCdiMonthly(), from: '2026-01-01', months: (exampleCdiMonthly().months ?? []).slice(1) };
}

/** `GET /api/indexes/Ipca/accumulated?from=2026-01-01&to=2026-12-15` ("Este ano"). */
export function exampleIpcaAccumulationThisYear(): IndexAccumulationResponse {
  return {
    indexType: 'Ipca',
    from: '2026-01-01',
    to: '2026-12-15',
    effectiveTo: '2026-11-30',
    accumulatedPercentage: 4.4716,
  };
}

/** `GET /api/indexes/Ipca/monthly?from=2026-01-01&to=2026-12-15` ("Este ano"). */
export function exampleIpcaMonthlyThisYear(): IndexMonthlyVariationResponse {
  return { ...exampleIpcaMonthly(), from: '2026-01-01', months: (exampleIpcaMonthly().months ?? []).slice(1) };
}

/** `GET /api/indexes/Cdi/monthly?from=2026-12-20&to=2026-12-30`: período sem cotação, 200 com `months` vazio (CA-23). */
export function exampleCdiMonthlyWithoutQuotes(): IndexMonthlyVariationResponse {
  return { indexType: 'Cdi', from: '2026-12-20', to: '2026-12-30', effectiveTo: null, months: [] };
}

/** Mensagem do 400 de `GET /api/indexes/Cdi/accumulated?from=2026-12-20&to=2026-12-30` (período sem cotação). */
export const CDI_WITHOUT_QUOTES_MESSAGE = 'Não há cotação do CDI entre 20/12/2026 e 29/12/2026. Escolha outro período.';
