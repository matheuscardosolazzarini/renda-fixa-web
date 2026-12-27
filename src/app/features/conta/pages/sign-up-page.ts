import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AccountForm } from '../components/account-form';

/** `/criar-conta`. */
@Component({
  selector: 'rf-sign-up-page',
  imports: [AccountForm],
  template: `
    <h1>Crie sua conta</h1>
    <rf-account-form mode="sign-up" />
  `,
  styleUrl: './account-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpPage {}
