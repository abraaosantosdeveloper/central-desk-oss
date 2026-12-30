// @ts-check
import { ApiError } from '../../api/ApiError.js'
import { el } from '../../core/dom.js'
import { isEmail, normalizeEmail } from '../../core/validation.js'
import { CodeField, Field, Form, resendButton } from '../../ui/forms.js'
import { toaster } from '../../ui/toast.js'
import { link } from '../../ui/widgets.js'
import { AuthView } from './AuthView.js'

export class ConfirmEmailView extends AuthView {
  render() {
    const known = normalizeEmail(this.session.pendingEmail || this.query.get('email') || '')
    const email = new Field({ name: 'email', label: 'E-mail do cadastro', type: 'email', value: known, attrs: { autocomplete: 'username' } })
    const code = new CodeField()
    email.element.hidden = !!known
    const form = new Form({
      fields: [email, code],
      submit: 'Confirmar e entrar',
      busyLabel: 'Confirmando…',
      block: true,
      validate: () => ({ ...(!isEmail(email.value) && { email: 'Informe o e-mail do cadastro.' }), ...(code.value.length !== 6 && { code: 'Digite os 6 dígitos do código.' }) }),
      onSubmit: async () => {
        await this.session.verifyEmail(email.value, code.value)
        toaster.success('E-mail confirmado! Boas-vindas ao CentralDesk.')
        this.context.router.replace('/')
      },
      onError: (error) => {
        code.value = ''
        if (!(error instanceof ApiError) || error.status !== 400) return false
        form.setError('Código inválido ou expirado.')
        return true
      },
    })
    const resend = resendButton({
      wait: known ? 60 : 0,
      signal: this.signal,
      send: async () => {
        if (isEmail(email.value)) return this.sendCode(() => this.api.auth.resendVerification(normalizeEmail(email.value)))
        email.setError('Informe o e-mail do cadastro para receber outro código.')
        return 0
      },
    })
    if (this.query.has('reenviado')) toaster.info('Sua conta ainda não foi confirmada. Enviamos um novo código para o seu e-mail.')

    return this.layout({
      title: 'Confirme seu e-mail',
      iconName: 'mail',
      steps: ['Dados e departamento', 'Confirmar o e-mail', 'Primeiro chamado'],
      current: 1,
      lead: known ? `Enviamos um código de 6 dígitos para ${known}. Ele vale por 10 minutos.` : 'Digite o e-mail do cadastro e o código de 6 dígitos que enviamos para ele.',
    },
    form.element,
    el('div', { class: 'row row--between' }, resend, link('/login', 'Voltar para o login')),
    el('p', { class: 'small muted' }, 'Não recebeu? Confira a caixa de spam. Cadastros não confirmados em 24 horas são descartados; depois disso, ', link('/criar-conta', 'crie a conta de novo'), '.'))
  }
}
