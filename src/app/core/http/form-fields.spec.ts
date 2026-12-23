import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, toApiError } from './api-error';
import { formFieldsForError } from './form-fields';
import { errorEnvelope } from './testing/envelopes';

const SCREEN_FIELDS = ['name', 'rate', 'issueDate', 'maturityDate'] as const;

function apiError(status: number, fields: readonly string[]): ApiError {
  const body = errorEnvelope(status, 'Confira e tente de novo.', fields);
  return toApiError(new HttpErrorResponse({ status, error: body }));
}

describe('formFieldsForError', () => {
  it('T-329 devolve os campos do erro na ordem da tela', () => {
    // Arrange
    const error = apiError(400, ['maturityDate', 'name', 'issueDate']);

    // Act
    const result = formFieldsForError(error, SCREEN_FIELDS);

    // Assert
    expect(result).toEqual(['name', 'issueDate', 'maturityDate']);
  });

  it.each([404, 409, 429])('T-329 devolve vazio no status %i, mesmo com um campo da tela', (status) => {
    // Arrange
    const error = apiError(status, ['rate']);

    // Act
    const result = formFieldsForError(error, SCREEN_FIELDS);

    // Assert
    expect(result).toEqual([]);
  });

  it('T-329 devolve vazio quando o erro não aponta campo', () => {
    // Arrange
    const error = apiError(400, []);

    // Act
    const result = formFieldsForError(error, SCREEN_FIELDS);

    // Assert
    expect(result).toEqual([]);
  });

  it.each([[['referenceDate']], [['rate', 'referenceDate']], [['from', 'to']]])(
    'T-329 devolve vazio quando há um campo que a tela não mostra (%j)',
    (fields) => {
      // Arrange
      const error = apiError(400, fields);

      // Act
      const result = formFieldsForError(error, SCREEN_FIELDS);

      // Assert
      expect(result).toEqual([]);
    },
  );
});
