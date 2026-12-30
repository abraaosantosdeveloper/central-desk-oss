// @ts-check
import { errorMessage } from '../../api/ApiError.js'
import { el, replace, reveal } from '../../core/dom.js'
import { formatCpf, isEmail, isStrongPassword, isValidCpf, normalizeEmail, onlyDigits } from '../../core/validation.js'
import { Field, Form, passwordChecklist } from '../../ui/forms.js'
import { button, callout, link, skeleton } from '../../ui/widgets.js'
import { AuthView } from './AuthView.js'

export class RegisterView extends AuthView {
  #slot = el('div', {}, skeleton('field', 5))

  render() {
    this.#load()
    return this.layout({ title: 'Criar conta', lead: 'Depois do cadastro, enviamos um código para confirmar seu e-mail.' },
      this.#slot,
      el('p', { class: 'muted' }, 'Já tem conta? ', link('/login', 'Entrar')))
  }

  async #load() {
    try {
      reveal(this.#slot, this.#form(await this.context.catalog.departments()))
    } catch (error) {
      replace(this.#slot, callout('danger', 'alert', errorMessage(error), ' ', button('Tentar de novo', () => this.#load())))
    }
  }

  #form(departments) {
    const { supportTeamName, emailPlaceholder } = this.context.config
    const name = new Field({ name: 'fullName', label: 'Nome completo', maxlength: 150, attrs: { autocomplete: 'name' } })
    const cpf = new Field({ name: 'cpf', label: 'CPF', format: formatCpf, attrs: { inputmode: 'numeric', placeholder: '000.000.000-00' } })
    const department = new Field({ name: 'departmentId', label: 'Departamento', options: [{ value: '', label: 'Escolha…', disabled: true }, ...departments.map((item) => ({ value: item.id, label: item.name }))] })
    const email = new Field({ name: 'email', label: 'E-mail', type: 'email', hint: 'Você vai receber um código neste e-mail.', attrs: { autocomplete: 'email', placeholder: emailPlaceholder } })
    const password = new Field({ name: 'password', label: 'Senha', type: 'password', attrs: { autocomplete: 'new-password' } })

    const approval = callout('info', 'info', `Entrar em ${supportTeamName} depende da aprovação de um administrador. Até lá, sua conta fica no departamento Geral e você já pode abrir chamados.`)
    approval.hidden = true
    department.control.addEventListener('change', () => {
      const chosen = departments.find((item) => item.id === department.value)
      approval.hidden = chosen?.name.trim().toLowerCase() !== supportTeamName.trim().toLowerCase()
    })

    return new Form({
      fields: [name, cpf, department, email, password],
      content: [name.element, cpf.element, department.element, approval, email.element, password.element, passwordChecklist(password)],
      submit: 'Criar conta',
      busyLabel: 'Criando…',
      block: true,
      validate: () => ({
        ...(!name.value.trim() && { fullName: 'Informe seu nome completo.' }),
        ...(!isValidCpf(cpf.value) && { cpf: 'CPF inválido.' }),
        ...(!department.value && { departmentId: 'Escolha seu departamento.' }),
        ...(!isEmail(email.value) && { email: 'Informe um e-mail válido.' }),
        ...(!isStrongPassword(password.value) && { password: 'A senha ainda não atende às regras.' }),
      }),
      onSubmit: async () => {
        const address = normalizeEmail(email.value)
        const created = await this.api.auth.register({ fullName: name.value.trim(), cpf: onlyDigits(cpf.value), email: address, password: password.value, departmentId: department.value })
        if (created?.status === 'PENDING_VERIFICATION') {
          this.session.pendingEmail = address
          this.context.router.go('/confirmar-email')
          return
        }
        const result = await this.session.login(address, password.value)
        if (result === 'code-required') this.context.router.go('/login/codigo')
        else this.context.router.replace('/')
      },
    }).element
  }
}
