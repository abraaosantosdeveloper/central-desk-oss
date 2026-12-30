// @ts-check
import { ApiError } from '../../api/ApiError.js'
import { el } from '../../core/dom.js'
import { CodeField, Form, resendButton } from '../../ui/forms.js'
import { link } from '../../ui/widgets.js'
import { AuthView } from './AuthView.js'

/** Segunda etapa do login: o código enviado por e-mail. O desafio fica num cookie HttpOnly. */
export class LoginCodeView extends AuthView {
  render() {
    const code = new CodeField()
    const trust = el('input', { type: 'checkbox', checked: true })
    const form = new Form({
      fields: [code],
      content: [code.element, el('label', { class: 'check' }, trust, el('span', {}, 'Confiar neste navegador por 30 dias', el('span', { class: 'option__hint' }, 'Desmarque em computadores compartilhados.')))],
      submit: 'Confirmar',
      block: true,
      validate: () => (code.value.length === 6 ? {} : { code: 'Digite os 6 dígitos do código.' }),
      onSubmit: async () => {
        await this.session.completeLogin(code.value, trust.checked)
        this.context.router.replace(this.redirectTarget)
      },
      onError: (error) => {
        code.value = ''
        if (!(error instanceof ApiError) || error.code !== 'login-challenge-expired') return false
        this.session.endReason = 'code-expired'
        this.context.router.replace('/login')
        return true
      },
    })
    const resend = resendButton({ wait: 60, signal: this.signal, send: () => this.sendCode(() => this.api.auth.resendLoginCode()) })
    return this.layout({ title: 'Confirme que é você', iconName: 'mail', lead: `Enviamos um código de 6 dígitos para ${this.session.pendingEmail || 'o seu e-mail'}. Ele vale por 5 minutos.` },
      form.element,
      el('div', { class: 'row row--between' }, resend, link('/login', 'Usar outra conta')),
      el('p', { class: 'small muted' }, 'Não pediu este código? Ignore o e-mail e avise um administrador. Códigos errados contam para o bloqueio da conta.'))
  }
}
