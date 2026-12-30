// @ts-check
import { el, replace } from '../../core/dom.js'
import { isEmail, isStrongPassword, normalizeEmail, PASSWORD_HINT } from '../../core/validation.js'
import { CodeField, Field, Form, resendButton } from '../../ui/forms.js'
import { button, buttonLink, link } from '../../ui/widgets.js'
import { AuthView } from './AuthView.js'

const STEPS = ['E-mail', 'Código e nova senha', 'Pronto']

/** "Esqueci minha senha" em 3 etapas. A API responde igual, exista a conta ou não. */
export class ForgotPasswordView extends AuthView {
  #root = el('div')
  #email = ''

  render() {
    this.#email = this.query.get('email') ?? ''
    this.#askEmail()
    return this.#root
  }

  #step(current, title, lead, ...content) {
    replace(this.#root, this.layout({ title, lead, steps: STEPS, current }, ...content))
  }

  #askEmail() {
    const email = new Field({ name: 'email', label: 'E-mail', type: 'email', value: this.#email, attrs: { autocomplete: 'username', placeholder: this.context.config.emailPlaceholder } })
    const form = new Form({
      fields: [email],
      submit: 'Enviar código',
      block: true,
      validate: () => (isEmail(email.value) ? {} : { email: 'Informe o e-mail da sua conta.' }),
      onSubmit: async () => {
        this.#email = normalizeEmail(email.value)
        await this.api.auth.forgotPassword(this.#email)
        this.#askCode()
      },
    })
    this.#step(0, 'Esqueci minha senha', 'Informe o e-mail da sua conta. Se ele estiver cadastrado, você recebe um código para criar uma nova senha.',
      form.element,
      el('p', { class: 'small muted' }, 'Conta bloqueada? A senha só pode ser redefinida por um administrador.'),
      link('/login', 'Voltar para o login'))
  }

  #askCode() {
    const code = new CodeField()
    const password = new Field({ name: 'newPassword', label: 'Nova senha', type: 'password', hint: PASSWORD_HINT, attrs: { autocomplete: 'new-password' } })
    const repeat = new Field({ name: 'repeat', label: 'Repita a nova senha', type: 'password', attrs: { autocomplete: 'new-password' } })
    const form = new Form({
      fields: [code, password, repeat],
      submit: 'Salvar nova senha',
      busyLabel: 'Salvando…',
      block: true,
      validate: () => ({
        ...(code.value.length !== 6 && { code: 'Digite os 6 dígitos do código.' }),
        ...(!isStrongPassword(password.value) && { newPassword: PASSWORD_HINT }),
        ...(password.value !== repeat.value && { repeat: 'As senhas não são iguais.' }),
      }),
      onSubmit: async () => {
        await this.api.auth.resetPassword(this.#email, code.value, password.value)
        this.#done()
      },
    })
    const resend = resendButton({ wait: 60, signal: this.signal, send: () => this.sendCode(() => this.api.auth.forgotPassword(this.#email)) })
    this.#step(1, 'Crie uma nova senha', `Digite o código enviado para ${this.#email}. Ele vale por 10 minutos.`,
      form.element,
      el('div', { class: 'row row--between' }, resend, button('Usar outro e-mail', () => this.#askEmail(), 'btn--ghost')))
  }

  #done() {
    this.#step(2, 'Senha alterada', 'Por segurança, encerramos as sessões abertas e removemos os navegadores confiáveis. Entre de novo com a nova senha.',
      buttonLink('/login', 'Ir para o login', '', 'btn--primary btn--block'))
  }
}
