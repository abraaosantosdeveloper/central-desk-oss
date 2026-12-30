// @ts-check
import { ApiError } from '../../api/ApiError.js'
import { el } from '../../core/dom.js'
import { normalizeEmail } from '../../core/validation.js'
import { Field, Form } from '../../ui/forms.js'
import { callout, link } from '../../ui/widgets.js'
import { AuthView } from './AuthView.js'

const REASONS = {
  expired: 'Sua sessão expirou. Entre novamente para continuar.',
  deactivated: 'Sua conta foi desativada por um administrador. Se achar que é um engano, fale com a equipe de atendimento.',
  closed: 'Sua conta foi encerrada e seus dados pessoais foram removidos.',
  'code-expired': 'A verificação expirou. Entre de novo para receber um novo código.',
}

export class LoginView extends AuthView {
  render() {
    const email = new Field({ name: 'email', label: 'E-mail', type: 'email', value: this.session.pendingEmail || this.query.get('email') || '', attrs: { autocomplete: 'username', placeholder: this.context.config.emailPlaceholder } })
    const password = new Field({ name: 'password', label: 'Senha', type: 'password', attrs: { autocomplete: 'current-password' } })
    const form = new Form({
      fields: [email, password],
      submit: 'Continuar',
      busyLabel: 'Entrando…',
      block: true,
      validate: () => ({ ...(!email.value.trim() && { email: 'Informe seu e-mail.' }), ...(!password.value && { password: 'Informe sua senha.' }) }),
      onSubmit: async () => {
        const result = await this.session.login(email.value, password.value)
        if (result === 'code-required') this.context.router.go(`/login/codigo${this.redirectSuffix}`)
        else this.context.router.replace(this.redirectTarget)
      },
      onError: (error) => this.#explain(error, email.value, form, password),
    })

    return this.layout({ title: 'Entrar', lead: 'Use o e-mail da sua conta para acessar seus chamados.' },
      this.session.endReason && callout('info', 'info', REASONS[this.session.endReason]),
      form.element,
      el('p', {}, link('/esqueci-senha', 'Esqueci minha senha')),
      el('p', { class: 'muted' }, 'Ainda não tem conta? ', link('/criar-conta', 'Criar conta')),
      el('p', { class: 'small muted' }, 'Criou a conta e não confirmou o e-mail? ', link('/confirmar-email', 'Digitar o código de confirmação')))
  }

  #explain(error, email, form, password) {
    password.value = ''
    if (!(error instanceof ApiError)) return false
    if (error.code === 'email-not-verified') {
      // A API já reenviou o código: segue para a confirmação
      this.session.pendingEmail = normalizeEmail(email)
      this.context.router.go('/confirmar-email?reenviado=1')
      return true
    }
    if (error.code === 'account-blocked') {
      form.setError('Conta bloqueada por segurança, após 5 tentativas erradas. Só um administrador pode liberar, gerando uma senha temporária para você.')
      return true
    }
    if (error.status === 401 || error.status === 403) {
      form.setError(error.status === 401 ? 'E-mail ou senha incorretos. Depois de 5 tentativas erradas, a conta é bloqueada.' : 'Sua conta está desativada. Fale com um administrador para reativá-la.')
      password.control.focus()
      return true
    }
    if (error.status === 429) {
      const seconds = error.retryAfter ?? 60
      form.setError(`${error.message} Tente de novo em ${Math.ceil(seconds / 60)} min.`)
      queueMicrotask(() => { form.submitButton.disabled = true })
      setTimeout(() => { form.submitButton.disabled = false }, seconds * 1000)
      return true
    }
    return false
  }
}
