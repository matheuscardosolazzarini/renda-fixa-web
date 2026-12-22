import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RfIntegerPipe } from './rf-integer.pipe';

@Component({
  selector: 'rf-integer-host',
  imports: [RfIntegerPipe],
  template: `<span>{{ value | rfInteger }}</span>`,
})
class IntegerHostComponent {
  readonly value = 1135;
}

describe('RfIntegerPipe', () => {
  const pipe = new RfIntegerPipe();

  it('separa os milhares com ponto, como em pt-BR', () => {
    // Arrange
    const value = 1135;

    // Act
    const result = pipe.transform(value);

    // Assert
    expect(result).toBe('1.135');
  });

  it('não põe separador em número de até três dígitos', () => {
    // Arrange
    const value = 704;

    // Act
    const result = pipe.transform(value);

    // Assert
    expect(result).toBe('704');
  });

  it('separa os milhares de cada grupo em números maiores', () => {
    // Arrange
    const value = 1234567;

    // Act
    const result = pipe.transform(value);

    // Assert
    expect(result).toBe('1.234.567');
  });

  it('devolve texto vazio para valor ausente', () => {
    // Arrange / Act
    const nullResult = pipe.transform(null);
    const undefinedResult = pipe.transform(undefined);

    // Assert
    expect(nullResult).toBe('');
    expect(undefinedResult).toBe('');
  });

  it('funciona como pipe no template', () => {
    // Arrange
    const fixture = TestBed.createComponent(IntegerHostComponent);

    // Act
    fixture.detectChanges();

    // Assert
    expect((fixture.nativeElement as HTMLElement).textContent).toBe('1.135');
  });
});
