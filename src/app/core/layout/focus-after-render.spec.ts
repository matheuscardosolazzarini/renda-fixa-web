import { ApplicationRef, Component, inject, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { focusAfterRender } from './focus-after-render';

/** Quem pede o foco: um componente, para o teste o destruir como a tela faria. */
@Component({ template: '' })
class Requester {
  readonly injector = inject(Injector);
}

describe('focusAfterRender', () => {
  let submit: HTMLButtonElement;
  let target: HTMLInputElement;
  let other: HTMLInputElement;

  beforeEach(() => {
    submit = document.createElement('button');
    target = document.createElement('input');
    other = document.createElement('input');
    document.body.append(submit, target, other);
    submit.focus();
  });

  afterEach(() => {
    submit.remove();
    target.remove();
    other.remove();
  });

  async function render(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  function requestFocus(requester = TestBed.createComponent(Requester)): void {
    focusAfterRender(document, requester.componentInstance.injector, () => {
      target.focus();
    });
  }

  it('só leva o foco depois da próxima renderização', async () => {
    // Act
    requestFocus();
    const before = document.activeElement;
    await render();

    // Assert
    expect(before).toBe(submit);
    expect(document.activeElement).toBe(target);
  });

  it('leva o foco quando o elemento que o tinha saiu da tela', async () => {
    // Act
    requestFocus();
    submit.remove();
    await render();

    // Assert
    expect(document.activeElement).toBe(target);
  });

  it('não rouba o foco que a pessoa levou a outro elemento', async () => {
    // Act
    requestFocus();
    other.focus();
    await render();

    // Assert
    expect(document.activeElement).toBe(other);
  });

  it('não leva o foco quando quem pediu foi destruído antes da renderização', async () => {
    // Arrange
    const requester = TestBed.createComponent(Requester);

    // Act
    requestFocus(requester);
    requester.destroy();
    await render();

    // Assert
    expect(document.activeElement).toBe(submit);
  });
});
