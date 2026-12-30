// @ts-check
import { ApiError, errorMessage } from '../api/ApiError.js'
import { el, icon, onPress } from '../core/dom.js'
import { formatAgo, formatDate } from '../core/format.js'
import { isStrongPassword, PASSWORD_HINT } from '../core/validation.js'
import { confirmScreen } from '../ui/actions.js'
import { CodeField, Field, Form, resendButton } from '../ui/forms.js'
import { modal } from '../ui/Modal.js'
import { toaster } from '../ui/toast.js'
import { button, callout, definitions, section, stateBox } from '../ui/widgets.js'
import { View } from './View.js'

export class ProfileView extends View {
  #security

  render() {
    const { user } = this.session
    this.#security = this.region({
      count: 3,
      load: async () => {
        const [twoFactor, devices] = await Promise.all([this.api.account.twoFactor(), this.api.account.trustedDevices()])
        return { twoFactor, devices }
      },
      render: (data) => this.#securityContent(data),
    })
    this.#security.reload()

    const name = new Field({ name: 'fullName', label: 'Nome completo', value: user.fullName, maxlength: 150, attrs: { autocomplete: 'name' } })
    const nameForm = new Form({
      fields: [name],
      submit: 'Salvar nome',
      busyLabel: 'Salvando…',
      validate: () => (name.value.trim() ? {} : { fullName: 'Informe seu nome.' }),
      onSubmit: async () => {
        await this.api.account.rename(name.value.trim())
        await this.session.load()
        toaster.success('Nome atualizado.')
      },
    })

    return this.page(
      this.header({ title: 'Meu perfil', subtitle: `${this.session.roleLabel} · ${user.departmentName}`, crumbs: [{ label: 'Meu perfil' }] }),
      el('div', { class: 'narrow stack' },
        section('Dados pessoais', nameForm.element,
          definitions([['E-mail', user.email], ['Departamento', user.departmentName], ['Conta criada', formatDate(user.createdAt)]]),
          user.departmentApprovalPending && callout('info', 'clock', `Seu pedido para entrar em ${this.context.config.supportTeamName} aguarda um administrador.`),
          el('p', { class: 'small muted' }, 'Para corrigir e-mail, CPF ou departamento, peça a um administrador.')),
        section('Segurança', this.#security.element),
        el('section', { class: 'section danger-zone' },
          el('h2', {}, 'Encerrar minha conta'),
          el('p', {}, 'Seus dados pessoais são anonimizados e o login deixa de funcionar. Os chamados continuam no histórico, sem o seu nome. Não dá para desfazer.'),
          button('Encerrar conta', () => this.#closeAccount(), 'btn--danger'))))
  }

  #securityContent({ twoFactor, devices }) {
    const status = twoFactor.mandatory
      ? 'Ligada. Obrigatória para administradores.'
      : twoFactor.enabled ? 'Ligada. Em navegadores novos, pedimos um código por e-mail.' : 'Desligada. Ligue para pedir um código por e-mail em navegadores novos.'
    const toggle = el('button', {
      type: 'button', role: 'switch', class: 'switch', 'aria-checked': String(twoFactor.enabled), 'aria-label': 'Verificação em duas etapas',
      disabled: twoFactor.mandatory, onclick: onPress(() => this.#toggleTwoFactor(twoFactor)),
    }, el('span'))
    const setting = (title, text, control) => el('div', { class: 'setting' }, el('div', { class: 'setting__text' }, el('strong', {}, title), el('span', { class: 'small muted' }, text)), control)

    return el('div', { class: 'stack' },
      setting('Senha', 'Trocar a senha encerra as outras sessões e remove os navegadores confiáveis.', button('Trocar senha', () => this.#changePassword(twoFactor), '', 'key')),
      setting('Verificação em duas etapas', status, toggle),
      setting('Navegadores confiáveis', 'Neles, o código por e-mail não é pedido por 30 dias.', devices.length > 0 && button('Remover todos', () => this.#removeAll(), 'btn--ghost')),
      devices.length
        ? el('ul', { class: 'rows', role: 'list' }, ...devices.map((device) => el('li', { class: 'setting' },
          icon(/iphone|android|celular|mobile|ipad/i.test(device.label) ? 'phone' : 'monitor', 20),
          el('div', { class: 'setting__text' }, el('strong', {}, device.label), el('span', { class: 'small muted' }, `${device.lastUsedAt ? `Usado ${formatAgo(device.lastUsedAt)}` : 'Ainda não usado'} · vence em ${formatDate(device.expiresAt)}`)),
          button('Remover', () => this.#run(() => this.api.account.removeDevice(device.id), `${device.label} removido.`)))))
        : stateBox('Nenhum navegador confiável no momento.'))
  }

  /** Executa, avisa e atualiza a área de segurança. */
  async #run(action, success) {
    try {
      await action()
      toaster.success(success)
    } catch (error) {
      toaster.error(errorMessage(error))
    }
    this.#security.reload({ silent: true })
  }

  #codeButton(send) {
    return resendButton({
      label: 'Enviar código',
      signal: this.signal,
      send: async () => {
        try {
          toaster.success((await send()).message)
          return 60
        } catch (error) {
          toaster.error(errorMessage(error))
          return error instanceof ApiError ? (error.retryAfter ?? 0) : 0
        }
      },
    })
  }

  #openForm(title, lead, options) {
    const form = new Form({ ...options, secondary: button('Cancelar', () => modal.close()), content: [el('p', {}, lead), ...options.content] })
    modal.open({ title, content: form.element, isDirty: () => form.dirty })
  }

  #changePassword(twoFactor) {
    const current = new Field({ name: 'currentPassword', label: 'Senha atual', type: 'password', attrs: { autocomplete: 'current-password' } })
    const password = new Field({ name: 'newPassword', label: 'Nova senha', type: 'password', hint: PASSWORD_HINT, attrs: { autocomplete: 'new-password' } })
    const repeat = new Field({ name: 'repeat', label: 'Repita a nova senha', type: 'password', attrs: { autocomplete: 'new-password' } })
    const code = twoFactor.enabled ? new CodeField({ label: 'Código enviado por e-mail' }) : null
    this.#openForm('Trocar senha', 'As outras sessões são encerradas; esta continua aberta.', {
      fields: [current, password, repeat, ...(code ? [code] : [])],
      content: [current.element, password.element, repeat.element, code?.element, code && this.#codeButton(() => this.api.account.sendPasswordCode())],
      submit: 'Trocar senha',
      busyLabel: 'Salvando…',
      validate: () => ({
        ...(!current.value && { currentPassword: 'Informe a senha atual.' }),
        ...(!isStrongPassword(password.value) && { newPassword: PASSWORD_HINT }),
        ...(password.value !== repeat.value && { repeat: 'As senhas não são iguais.' }),
        ...(code && code.value.length !== 6 && { code: 'Digite o código enviado por e-mail.' }),
      }),
      onSubmit: async () => {
        await this.api.account.changePassword(current.value, password.value, code?.value)
        modal.finish()
        toaster.success('Senha alterada. As outras sessões foram encerradas.')
        this.#security.reload({ silent: true })
      },
    })
  }

  #toggleTwoFactor(twoFactor) {
    if (!twoFactor.enabled) return this.#run(() => this.api.account.enableTwoFactor(), 'Verificação em duas etapas ligada.')
    const current = new Field({ name: 'currentPassword', label: 'Senha atual', type: 'password', attrs: { autocomplete: 'current-password' } })
    const code = new CodeField({ label: 'Código de 6 dígitos' })
    this.#openForm('Desligar a verificação em duas etapas', 'Confirme com sua senha e o código enviado ao seu e-mail. Os navegadores confiáveis serão removidos.', {
      fields: [current, code],
      content: [current.element, code.element, this.#codeButton(() => this.api.account.sendDisableCode())],
      submit: 'Desligar',
      danger: true,
      validate: () => ({ ...(!current.value && { currentPassword: 'Informe sua senha.' }), ...(code.value.length !== 6 && { code: 'Digite o código enviado por e-mail.' }) }),
      onSubmit: async () => {
        await this.api.account.disableTwoFactor(current.value, code.value)
        modal.finish()
        toaster.success('Verificação em duas etapas desligada.')
        this.#security.reload({ silent: true })
      },
    })
  }

  #removeAll() {
    modal.open(confirmScreen({
      title: 'Remover todos os navegadores confiáveis?',
      description: 'Na próxima vez que você entrar em qualquer um deles, pediremos o código por e-mail.',
      label: 'Remover todos',
      onConfirm: () => this.#run(() => this.api.account.removeAllDevices(), 'Navegadores confiáveis removidos.'),
    }))
  }

  #closeAccount() {
    const password = new Field({ name: 'password', label: 'Digite sua senha para confirmar', type: 'password', attrs: { autocomplete: 'current-password' } })
    this.#openForm('Encerrar minha conta', 'Seus dados pessoais serão anonimizados e você sai de todos os dispositivos. Esta ação não pode ser desfeita.', {
      fields: [password],
      content: [password.element],
      submit: 'Encerrar conta',
      danger: true,
      validate: () => (password.value ? {} : { password: 'Digite sua senha para confirmar.' }),
      onSubmit: async () => {
        await this.api.account.close(password.value)
        modal.finish()
        this.session.end('closed')
      },
    })
  }
}
