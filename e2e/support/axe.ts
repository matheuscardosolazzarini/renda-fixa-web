import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

// WCAG 2.2 A e AA: as regras 2.0, 2.1 e 2.2 marcadas como A ou AA.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Roda o axe na página como está agora e reprova com a lista das violações (regra, impacto e elementos). Com `only`, um
 * seletor, confere só aquela parte da página.
 */
export async function expectNoViolations(page: Page, only?: string): Promise<void> {
  const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (only !== undefined) builder.include(only);
  const { violations } = await builder.analyze();

  expect(
    violations.map((violation) => ({
      regra: violation.id,
      impacto: violation.impact,
      ajuda: violation.help,
      elementos: violation.nodes.map((node) => node.target.join(' ')),
    })),
  ).toEqual([]);
}
