// @ts-check
import { ApiError } from '../../api/ApiError.js'
import { isStrongPassword, PASSWORD_HINT } from '../../core/validation.js'
import { CodeField, Field, Form, resendButton } from '../../ui/forms.js'
import { toaster } from '../../ui/toast.js'
import { button } from '../../ui/widgets.js'
import { AuthView } from './AuthView.js'

/** Entrou com a senha temporária de um administrador: troca obrigatória antes de qualquer outra tela. */
export class RequiredPasswordView extends AuthView {
  render() {
    const current = new Field({ name: 'currentPassword', label: 'Senha temporária', type: 'password', attrs: { autocomplete: 'current-password' } })
    const password = new Field({ name: 'newPassword', label: 'Nova senha', type: 'password', hint: PASSWORD_HINT, attrs: { autocomplete: 'new-password' } })
    const repeat = new Field({ name: 'repeat', label: 'Repita a nova senha', type: 'password', attrs: { autocomplete: 'new-password' } })
    const code = new CodeField({ label: 'Código enviado por e-mail' })
    code.element.hidden = true
    const send = () => this.sendCode(() => this.api.account.sendPasswordCode())
    const resend = resendButton({ label: 'Enviar outro código', send, signal: this.signal })
    resend.hidden = true

    const form = new Form({
      fields: [current, password, repeat, code],
      content: [current.element, password.element, repeat.element, code.element, resend],
      submit: 'Salvar e continuar',
      busyLabel: 'Salvando…',
      block: true,
      validate: () => ({
        ...(!current.value && { currentPassword: 'Informe a senha temporária.' }),
        ...(!isStrongPassword(password.value) && { newPassword: PASSWORD_HINT }),
        ...(password.value !== repeat.value && { repeat: 'As senhas não são iguais.' }),
      }),
      onSubmit: async () => {
        await this.api.account.changePassword(current.value, password.value, code.element.hidden ? undefined : code.value)
        await this.session.load()
        toaster.success('Senha criada. Tudo pronto!')
        this.context.router.replace('/')
      },
      onError: (error) => {
        // Com a verificação em duas etapas ligada, a troca também pede um código do e-mail
        if (error instanceof ApiError && error.fieldErrors.code && code.element.hidden) {
          code.element.hidden = false
          resend.hidden = false
          send()
        }
      },
    })
    return this.layout({ title: 'Defina sua nova senha', iconName: 'key', lead: 'Um administrador redefiniu sua senha. Para continuar, troque a senha temporária por uma só sua.' },
      form.element,
      button('Sair', () => this.session.logout(), 'btn--ghost', 'logout'))
  }
}
