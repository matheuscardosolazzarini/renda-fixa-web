import { PROJECT_NUMBERS } from './data/project-numbers';
import { ABOUT_ROUTES } from './sobre.routes';

describe('rotas da Sobre o projeto', () => {
  it('fornece os números gerados no build pelo token, no formato do gerador', () => {
    // Arrange
    const route = ABOUT_ROUTES[0];

    // Act
    const provided = route.providers?.find(
      (provider) => typeof provider === 'object' && 'provide' in provider && provider.provide === PROJECT_NUMBERS,
    );

    // Assert
    expect(provided).toBeDefined();
    const value = (provided as { useValue: Record<string, unknown> }).useValue;
    expect(Object.keys(value).sort()).toEqual([
      'apiMutationScore',
      'apiTests',
      'designSystemComponents',
      'generatedAt',
      'webTests',
    ]);
    expect(value['generatedAt']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(value['apiMutationScore']).toMatch(/^\d+,\d{2}$/);
    for (const key of ['apiTests', 'webTests', 'designSystemComponents']) {
      expect(Number.isInteger(value[key])).toBe(true);
      expect(value[key]).toBeGreaterThan(0);
    }
  });
});
