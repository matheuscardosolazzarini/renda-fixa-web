import { ApiError, GENERIC_ERROR_MESSAGE } from './api-error';
import { writeErrorMessage } from './write-error-message';

describe('writeErrorMessage', () => {
  it('T-170 mostra as mensagens próprias de conflito para formulário e exclusão', () => {
    // Arrange
    const error = new ApiError(409, 'conflito');

    // Act
    const formMessages = (['create-investment', 'edit-investment', 'create-deposit'] as const).map((operation) =>
      writeErrorMessage(error, operation),
    );
    const deleteMessage = writeErrorMessage(error, 'delete-investment');

    // Assert
    expect(formMessages).toEqual(
      Array(3).fill(
        'Outra alteração neste investimento chegou ao mesmo tempo. O que você digitou continua aqui: tente de novo.',
      ),
    );
    expect(deleteMessage).toBe(
      'Outra alteração neste investimento chegou ao mesmo tempo. Ele não foi excluído: tente de novo.',
    );
  });

  it('T-171 mostra as mensagens próprias de limite sem contagem', () => {
    // Arrange
    const error = new ApiError(429, 'limite');

    // Act
    const formMessage = writeErrorMessage(error, 'edit-investment');
    const deleteMessage = writeErrorMessage(error, 'delete-investment');

    // Assert
    expect(formMessage).toBe(
      'Muitas alterações em pouco tempo. Aguarde alguns instantes e tente de novo. O que você digitou continua aqui.',
    );
    expect(deleteMessage).toBe('Muitas alterações em pouco tempo. Aguarde alguns instantes e tente excluir de novo.');
    expect(`${formMessage} ${deleteMessage}`).not.toMatch(/\d+ segundos?/);
  });

  it('T-172 usa uma mensagem sem afirmar o resultado para cada operação sem resposta', () => {
    // Arrange
    const error = new ApiError(0, 'conexão', true);
    const operations = ['create-investment', 'edit-investment', 'delete-investment', 'create-deposit'] as const;

    // Act
    const messages = operations.map((operation) => writeErrorMessage(error, operation));

    // Assert
    expect(messages).toEqual([
      'Não tivemos resposta ao salvar o investimento. Confira em Meus investimentos se ele já aparece antes de tentar de novo.',
      'Não tivemos resposta ao salvar as alterações. Confira o investimento antes de tentar de novo.',
      'Não tivemos resposta ao excluir. Confira em Meus investimentos se ele ainda aparece.',
      'Não tivemos resposta ao registrar o depósito. Confira em Depósitos se ele já aparece antes de tentar de novo.',
    ]);
    expect(messages.join(' ')).not.toMatch(/salvo|continuam salvos/i);
  });

  it('T-173 e T-174 preserva a mensagem 400, substitui 404 por texto sem identificador e usa a genérica nos demais status', () => {
    // Arrange
    const clientMessage = 'A taxa informada não é válida.';

    // Act
    const badRequest = writeErrorMessage(new ApiError(400, clientMessage), 'create-investment');
    const notFound = writeErrorMessage(
      new ApiError(404, 'Não encontrado: 123e4567-e89b-12d3-a456-426614174000'),
      'edit-investment',
    );
    const serverError = writeErrorMessage(new ApiError(500, 'detalhe técnico'), 'create-deposit');

    // Assert
    expect(badRequest).toBe(clientMessage);
    expect(notFound).toBe('Este investimento não existe mais. Ele pode ter sido excluído em outra aba.');
    expect(notFound).not.toMatch(/[0-9a-f]{8}-[0-9a-f-]{27}/i);
    expect(serverError).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('usa textos próprios na falha parcial do depósito, sem a frase sobre o que foi digitado', () => {
    // Arrange
    const operation = 'partial-deposit';

    // Act
    const conflict = writeErrorMessage(new ApiError(409, 'conflito'), operation);
    const rateLimit = writeErrorMessage(new ApiError(429, 'limite'), operation);
    const notFound = writeErrorMessage(new ApiError(404, 'Não encontrado'), operation);
    const serverError = writeErrorMessage(new ApiError(500, 'detalhe técnico'), operation);
    const noResponse = writeErrorMessage(new ApiError(0, 'conexão', true), operation);

    // Assert
    expect(conflict).toBe('Outra alteração neste investimento chegou ao mesmo tempo.');
    expect(rateLimit).toBe('Muitas alterações em pouco tempo. Aguarde alguns instantes.');
    expect(notFound).toBe('Este investimento não existe mais. Ele pode ter sido excluído em outra aba.');
    expect(serverError).toBe(GENERIC_ERROR_MESSAGE);
    expect(noResponse).toBe(
      'Não tivemos resposta ao registrar o depósito. Confira em Depósitos se ele já aparece antes de tentar de novo.',
    );
    expect(`${conflict} ${rateLimit} ${notFound}`).not.toContain('continua aqui');
  });
});

describe('writeErrorMessage: acesso (W8)', () => {
  const access = new ApiError(401, 'leitura', false, [], true);

  it.each([
    [
      'create-investment',
      'Não conseguimos confirmar o seu acesso agora. Nada foi salvo: espere um pouco e tente de novo.',
    ],
    [
      'edit-investment',
      'Não conseguimos confirmar o seu acesso agora. Nada foi salvo: espere um pouco e tente de novo.',
    ],
    [
      'create-deposit',
      'Não conseguimos confirmar o seu acesso agora. Nada foi salvo: espere um pouco e tente de novo.',
    ],
    [
      'delete-investment',
      'Não conseguimos confirmar o seu acesso agora. O investimento não foi excluído: espere um pouco e tente de novo.',
    ],
    ['partial-deposit', 'Não conseguimos confirmar o seu acesso agora. Espere um pouco.'],
  ] as const)('T-369 usa o texto da falha passageira em %s', (operation, expected) => {
    // Arrange
    const error = access;

    // Act
    const message = writeErrorMessage(error, operation);

    // Assert
    expect(message).toBe(expected);
  });

  it.each(['create-investment', 'edit-investment', 'delete-investment', 'create-deposit', 'partial-deposit'] as const)(
    'T-369 mostra a mensagem da API no 503 em %s',
    (operation) => {
      // Arrange
      const apiMessage = 'Não conseguimos confirmar o seu acesso agora. Espere um pouco e tente de novo.';

      // Act
      const message = writeErrorMessage(new ApiError(503, apiMessage), operation);

      // Assert
      expect(message).toBe(apiMessage);
    },
  );
});
