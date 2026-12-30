// @ts-check
// Dados e ações de uma conta, tudo na mesma janela.
import { errorMessage } from '../../api/ApiError.js'
import { busy, el, replace, reveal } from '../../core/dom.js'
import { accountRoleLabel, PRIVILEGE_LABELS, privilegeOf } from '../../core/domain.js'
import { formatDate, formatDateTime } from '../../core/format.js'
import { formatCpf, isEmail, isValidCpf, maskCpf, normalizeEmail, onlyDigits } from '../../core/validation.js'
import { actionList } from '../../ui/actions.js'
import { Field, Form } from '../../ui/forms.js'
import { modal } from '../../ui/Modal.js'
import { toaster } from '../../ui/toast.js'
import { accountTag, avatar, button, callout, definitions, skeleton, stateBox } from '../../ui/widgets.js'

export class UserDialog {
  #context
  #userId
  #user = null
  #changed
  #body = el('div', { class: 'stack' })

  /**
   * @param {import('../../app.js').Context} context
   * @param {() => void} changed  avisa a lista para se atualizar
   */
  constructor(context, userId, changed) {
    this.#context = context
    this.#userId = userId
    this.#changed = changed
  }

  get #api() { return this.#context.api.admin }

  open(title) {
    modal.open({ title, content: this.#body })
    replace(this.#body, skeleton('list', 4))
    this.#load()
  }

  async #load() {
    try {
      this.#user = await this.#api.user(this.#userId)
      this.#draw()
    } catch (error) {
      replace(this.#body, stateBox(errorMessage(error), button('Tentar de novo', () => this.#load()), 'alert'))
    }
  }

  #note(user) {
    if (user.status === 'BLOCKED') return callout('danger', 'lock', `Bloqueada${user.blockedAt ? ` em ${formatDateTime(user.blockedAt)}` : ''} após 5 tentativas de senha. Redefinir a senha libera o acesso.`)
    if (user.status === 'DEACTIVATED') return callout('info', 'ban', `Desativada${user.deactivatedAt ? ` em ${formatDate(user.deactivatedAt)}` : ''}. O login está bloqueado. A anonimização fica disponível aqui.`)
    if (user.status === 'PENDING_VERIFICATION') return callout('warning', 'mail', 'Ainda não confirmou o e-mail do cadastro.')
    if (user.departmentApprovalPending) return callout('info', 'clock', 'Tem um pedido de entrada aguardando em Aprovações.')
    return null
  }

  #draw() {
    const user = this.#user
    const actions = this.#actions(user)
    reveal(this.#body,
      el('div', { class: 'row' }, avatar(user.fullName, 44), el('div', {}, el('strong', {}, user.fullName), el('div', { class: 'small muted' }, `${user.departmentName} · ${accountRoleLabel(user)}`))),
      this.#note(user),
      definitions([['E-mail', user.email], ['CPF', maskCpf(user.cpf)], ['Situação', accountTag(user.status)], ['Conta criada', formatDate(user.createdAt)]]),
      actions.length && actionList(actions),
      user.id === this.#context.session.user.id && el('p', { class: 'small muted' }, 'Seu privilégio e sua senha são alterados por outra pessoa administradora ou pelo seu perfil.'))
  }

  #actions(user) {
    const self = user.id === this.#context.session.user.id
    const active = user.status === 'ACTIVE'
    const live = active || user.status === 'BLOCKED'
    return [
      live && !self && { label: 'Redefinir senha', icon: 'key', screen: true, run: () => this.#confirmReset() },
      active && { label: 'Editar dados', icon: 'edit', screen: true, run: () => this.#edit() },
      active && !self && { label: 'Alterar privilégio', icon: 'userCheck', screen: true, run: () => this.#privilege() },
      live && !self && { label: 'Desativar conta', icon: 'ban', danger: true, run: () => this.#act(() => this.#api.deactivate(user.id), 'Conta desativada.'), confirm: { title: `Desativar a conta de ${user.fullName}?`, description: 'O login é bloqueado na hora, as sessões são encerradas e os chamados em atendimento voltam para a fila. Dá para reativar depois.', label: 'Desativar conta' } },
      user.status === 'DEACTIVATED' && { label: 'Reativar conta', icon: 'reopen', run: () => this.#act(() => this.#api.reactivate(user.id), 'Conta reativada.'), confirm: { title: `Reativar a conta de ${user.fullName}?`, description: 'A pessoa volta a poder entrar com a senha que já tinha.', label: 'Reativar' } },
      user.status === 'DEACTIVATED' && !self && { label: 'Anonimizar conta', icon: 'trash', danger: true, run: () => this.#act(() => this.#api.anonymize(user.id), 'Conta anonimizada.'), confirm: { title: `Anonimizar a conta de ${user.fullName}?`, description: 'Nome, CPF e e-mail são apagados. Os chamados continuam no histórico, sem identificar a pessoa. Esta ação não pode ser desfeita.', label: 'Anonimizar' } },
    ].filter(Boolean)
  }

  /** Ação vinda de uma confirmação; a janela fecha quando ela termina. */
  async #act(action, success) {
    try {
      await action()
      toaster.success(success)
    } catch (error) {
      toaster.error(errorMessage(error))
    }
    this.#changed()
  }

  /** Volta para os dados da conta, atualizados. */
  #refresh() {
    modal.back()
    this.#load()
    this.#changed()
  }

  #confirmReset() {
    const user = this.#user
    const error = el('div')
    const confirm = button('Gerar senha temporária', async () => {
      try {
        const temporary = await this.#api.resetPassword(user.id)
        modal.swap(this.#temporaryScreen(temporary))
        this.#load()
        this.#changed()
      } catch (failure) {
        replace(error, callout('danger', 'alert', errorMessage(failure)))
      }
    }, 'btn--primary')
    modal.push({
      title: `Redefinir a senha de ${user.fullName}?`,
      content: el('div', { class: 'form' }, el('p', {}, 'Geramos uma senha temporária para você entregar pessoalmente. A pessoa troca no primeiro acesso, e a conta é desbloqueada.'), error,
        el('div', { class: 'modal__actions' }, button('Cancelar', () => modal.back()), confirm)),
    })
  }

  #temporaryScreen({ temporaryPassword, expiresAt }) {
    const copy = button('Copiar', async () => {
      try {
        await navigator.clipboard.writeText(temporaryPassword)
        toaster.success('Senha copiada.')
      } catch {
        toaster.error('Não foi possível copiar. Selecione a senha e copie manualmente.')
      }
    }, '', 'copy')
    return {
      title: 'Senha temporária',
      content: el('div', { class: 'form' },
        el('p', {}, `Entregue pessoalmente. Vale até ${formatDateTime(expiresAt)} e precisa ser trocada no primeiro acesso.`),
        el('div', { class: 'secret' }, el('code', {}, temporaryPassword), copy),
        callout('warning', 'warning', 'Esta é a única vez que a senha aparece. Ela não é enviada por e-mail.'),
        el('div', { class: 'modal__actions' }, button('Já entreguei', () => modal.back(), 'btn--primary'))),
    }
  }

  #edit() {
    const user = this.#user
    const name = new Field({ name: 'fullName', label: 'Nome completo', value: user.fullName, maxlength: 150 })
    const cpf = new Field({ name: 'cpf', label: 'CPF', value: formatCpf(user.cpf ?? ''), format: formatCpf, attrs: { inputmode: 'numeric' } })
    const department = new Field({ name: 'departmentId', label: 'Departamento', options: [{ value: user.departmentId, label: user.departmentName }] })
    const email = new Field({ name: 'email', label: 'E-mail', type: 'email', value: user.email })
    this.#context.catalog.departments().then((list) => {
      replace(department.control, ...list.map((item) => el('option', { value: item.id }, item.name)))
      department.value = user.departmentId
    }, () => {})

    const form = new Form({
      fields: [name, cpf, department, email],
      content: [el('p', {}, 'Trocar o e-mail encerra as sessões da pessoa, porque o e-mail é o login.'), name.element, cpf.element, department.element, email.element],
      submit: 'Salvar',
      busyLabel: 'Salvando…',
      secondary: button('Cancelar', () => modal.back()),
      validate: () => ({
        ...(!name.value.trim() && { fullName: 'Informe o nome.' }),
        ...(!isValidCpf(cpf.value) && { cpf: 'CPF inválido.' }),
        ...(!isEmail(email.value) && { email: 'Informe um e-mail válido.' }),
      }),
      onSubmit: async () => {
        await this.#api.updateUser(user.id, { fullName: name.value.trim(), cpf: onlyDigits(cpf.value), email: normalizeEmail(email.value), departmentId: department.value })
        toaster.success('Dados da conta atualizados.')
        this.#refresh()
      },
    })
    modal.push({ title: 'Editar dados', content: form.element, isDirty: () => form.dirty })
  }

  #privilege() {
    const user = this.#user
    const { supportTeamName } = this.#context.config
    const hints = {
      ADMIN: 'Gerencia contas, categorias e aprovações, vê todos os chamados e atende.',
      COORDINATOR: 'Acompanha os chamados que o próprio setor abriu ou recebeu.',
      COLLABORATOR: `Abre e acompanha os próprios chamados. Em ${supportTeamName}, continua atendendo.`,
    }
    let chosen = privilegeOf(user)
    const error = el('div')
    const save = el('button', { type: 'submit', class: 'btn btn--primary', disabled: true }, 'Salvar')
    const form = el('form', {
      class: 'form',
      onsubmit: async (event) => {
        event.preventDefault()
        try {
          await busy(save, this.#api.changePrivilege(user.id, chosen))
          toaster.success(`Privilégio alterado para ${PRIVILEGE_LABELS[chosen]}.`)
          this.#refresh()
        } catch (failure) {
          replace(error, callout('danger', 'alert', errorMessage(failure)))
        }
      },
    },
    el('p', {}, 'Vale na hora.'),
    el('fieldset', { class: 'choices' }, el('legend', { class: 'sr-only' }, 'Nível de privilégio'), ...Object.entries(PRIVILEGE_LABELS).map(([level, label]) => {
      const blocked = level === 'ADMIN' && !user.ticketHandler
      return el('label', { class: blocked ? 'choice is-disabled' : 'choice' },
        el('input', { type: 'radio', name: 'privilegio', value: level, checked: level === chosen, disabled: blocked, onchange: () => { chosen = level; save.disabled = level === privilegeOf(user) } }),
        el('span', { class: 'choice__name' }, el('strong', {}, label), el('span', { class: 'option__hint' }, blocked ? `Somente contas de ${supportTeamName}` : hints[level])))
    })),
    error,
    el('div', { class: 'form__actions' }, button('Cancelar', () => modal.back()), save))
    modal.push({ title: 'Alterar privilégio', content: form })
  }
}
