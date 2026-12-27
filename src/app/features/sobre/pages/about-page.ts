import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RfDateOnlyPipe } from '../../../shared/format/rf-date-only.pipe';
import { RfIntegerPipe } from '../../../shared/format/rf-integer.pipe';
import { RfButton } from '../../../shared/ui/rf-button/rf-button';
import { AboutArchitecture } from '../components/about-architecture';
import { AboutDecisions } from '../components/about-decisions';
import { PROJECT_NUMBERS } from '../data/project-numbers';

/**
 * Sobre o projeto (`/sobre-o-projeto`): a única tela com o lado técnico. Não chama a API. Os quatro números e a data vêm
 * do token `PROJECT_NUMBERS`, gerado no build; o resto é texto escrito a partir dos documentos dos dois repositórios, e
 * só descreve o que já existe (a Entrega não cita o que ainda é da W6; a AWS da F11 aparece como validada em emulador,
 * sem dizer que está no ar).
 */
@Component({
  selector: 'rf-about-page',
  imports: [AboutArchitecture, AboutDecisions, RfButton, RfDateOnlyPipe, RfIntegerPipe, RouterLink],
  templateUrl: './about-page.html',
  styleUrl: './about-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPage {
  protected readonly numbers = inject(PROJECT_NUMBERS);

  protected readonly steps: readonly string[] = [
    'A especificação muda antes do código',
    'Um especialista em renda fixa revisa a especificação e escreve os casos de referência, conferidos à mão',
    'Os testes vêm antes da implementação',
    'Revisão de arquitetura, verificação independente e QA exploratório',
    'PR com o CI verde; a imagem da API só recebe a tag latest depois do smoke test',
  ];

  protected readonly delivery: readonly string[] = [
    'O Docker Compose sobe a API, o login e um PostgreSQL para cada um',
    'GitHub Actions na API: build e testes a cada push, mutation testing toda semana e imagem publicada no GHCR a cada merge na main, depois do smoke test',
    'Testes de integração com Testcontainers e regras de arquitetura com NetArchTest',
    'Infraestrutura na AWS com Terraform, validada em emulador',
    'No front, o CI confere formatação, lint, tipos, testes com cobertura, o tamanho do bundle e os testes ponta a ponta contra a API',
  ];

  protected readonly apiRepository = 'https://github.com/matheuscardosolazzarini/renda-fixa-api';
  protected readonly webRepository = 'https://github.com/matheuscardosolazzarini/renda-fixa-web';
}
