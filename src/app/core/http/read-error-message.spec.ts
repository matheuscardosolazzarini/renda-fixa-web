import { ApiError, CONNECTION_ERROR_MESSAGE, GENERIC_ERROR_MESSAGE } from './api-error';
import { readErrorMessage } from './read-error-message';

describe('readErrorMessage', () => {
  const noResponse = new ApiError(0, CONNECTION_ERROR_MESSAGE, true);

  it('T-266 sem resposta do CDI diz que o CDI não carregou, sem falar de seus dados', () => {
    // Arrange
    const operation = 'cdi';

    // Act
    const message = readErrorMessage(noResponse, operation);

    // Assert
    expect(message).toBe('Não conseguimos carregar o CDI agora. Tente de novo em alguns instantes.');
    expect(message).not.toMatch(/seus dados|conexão/i);
  });

  it('T-266 sem resposta da inflação diz que a inflação não carregou', () => {
    // Arrange
    const operation = 'inflation';

    // Act
    const message = readErrorMessage(noResponse, operation);

    // Assert
    expect(message).toBe('Não conseguimos carregar a inflação agora. Tente de novo em alguns instantes.');
    expect(message).not.toMatch(/seus dados|conexão/i);
  });

  it('T-266 sem resposta dos dois indicadores tem um texto só', () => {
    // Arrange
    const operation = 'indexes';

    // Act
    const message = readErrorMessage(noResponse, operation);

    // Assert
    expect(message).toBe('Não conseguimos carregar o CDI e a inflação agora. Tente de novo em alguns instantes.');
    expect(message).not.toMatch(/seus dados|conexão/i);
  });

  it.each(['cdi', 'inflation', 'indexes'] as const)('T-266 400 da API mostra a mensagem da API em %s', (operation) => {
    // Arrange
    const apiMessage = 'O período não tem cotação do CDI.';

    // Act
    const message = readErrorMessage(new ApiError(400, apiMessage), operation);

    // Assert
    expect(message).toBe(apiMessage);
  });

  it.each(['cdi', 'inflation', 'indexes'] as const)(
    'T-266 500 mostra a mensagem genérica do core em %s, sem o detalhe técnico',
    (operation) => {
      // Arrange
      const error = new ApiError(500, GENERIC_ERROR_MESSAGE);

      // Act
      const message = readErrorMessage(error, operation);

      // Assert
      expect(message).toBe(GENERIC_ERROR_MESSAGE);
    },
  );

  it('T-266 o texto da carteira não muda', () => {
    // Arrange
    const expected = 'Não conseguimos carregar seus investimentos. Seus dados continuam salvos.';

    // Act
    const message = CONNECTION_ERROR_MESSAGE;

    // Assert
    expect(message).toBe(expected);
  });
});
