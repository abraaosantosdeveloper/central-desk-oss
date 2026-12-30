// @ts-check
import { el } from '../../core/dom.js'
import { accountRoleLabel } from '../../core/domain.js'
import { formatDate, plural } from '../../core/format.js'
import { FilterBar } from '../../ui/filters.js'
import { SearchBox } from '../../ui/SearchBox.js'
import { pagination, table } from '../../ui/table.js'
import { accountTag, avatar, stateBox } from '../../ui/widgets.js'
import { View } from '../View.js'
import { UserDialog } from './UserDialog.js'

const PAGE_SIZE = 20

export class UsersView extends View {
  #page = 0
  #search = ''
  #departments = []
  #filters
  #list

  render() {
    this.#filters = new FilterBar({ filters: this.#definitions(), values: { status: '', role: '', departmentId: '' }, signal: this.signal, onChange: () => this.#reset(), prepare: () => this.#loadDepartments() })
    const search = new SearchBox({ label: 'Buscar pessoas', placeholder: 'Buscar por nome ou e-mail', signal: this.signal, onSearch: (value) => { this.#search = value; this.#reset() } })
    this.#list = this.region({
      count: 8,
      load: () => this.api.admin.users({ search: this.#search, ...this.#filters.values, page: this.#page, size: PAGE_SIZE }),
      render: (data) => this.#table(data),
    })
    this.live(this.#list)

    return this.page(
      this.header({ title: 'Usuários', subtitle: 'Toque em uma pessoa para ver os dados e as ações da conta.', crumbs: [{ label: 'Administração' }, { label: 'Usuários' }] }),
      el('div', { class: 'toolbar' }, search.element, this.#filters.element),
      this.#list.element)
  }

  async #loadDepartments() {
    try {
      this.#departments = await this.context.catalog.departments()
      this.#filters.update(this.#definitions())
    } catch {
      // Sem a lista, o filtro de departamento fica só com "Todos"
    }
  }

  #definitions() {
    return [
      {
        id: 'status', label: 'Situação', all: 'Todas', options: [
          { value: 'ACTIVE', label: 'Ativas' }, { value: 'BLOCKED', label: 'Bloqueadas' }, { value: 'PENDING_VERIFICATION', label: 'Confirmando e-mail' },
          { value: 'DEACTIVATED', label: 'Desativadas' }, { value: 'ANONYMIZED', label: 'Anonimizadas' }],
      },
      { id: 'role', label: 'Papel', all: 'Todos', options: [{ value: 'ADMIN', label: 'Administradores' }, { value: 'COORDINATOR', label: 'Coordenadores' }, { value: 'HANDLER', label: 'Atendentes' }, { value: 'COLLABORATOR', label: 'Colaboradores' }] },
      { id: 'departmentId', label: 'Departamento', all: 'Todos', options: this.#departments.map((item) => ({ value: item.id, label: item.name })) },
    ]
  }

  #reset() {
    this.#page = 0
    this.#list.reload()
  }

  #table({ content, totalPages, totalElements }) {
    if (!content.length) return stateBox('Nenhuma conta com esses filtros.')
    const me = this.session.user.id
    return el('div', { class: 'stack' },
      table({
        caption: 'Contas',
        rows: content,
        columns: [
          {
            label: 'Pessoa',
            main: true,
            render: (user) => el('button', { type: 'button', class: 'person-button', 'aria-haspopup': 'dialog', onclick: () => this.#openUser(user) },
              avatar(user.fullName, 32),
              el('span', {}, el('strong', {}, user.fullName, user.id === me ? ' (você)' : ''), el('span', { class: 'small muted block' }, user.email))),
          },
          { label: 'Departamento', render: (user) => el('span', {}, user.departmentName, user.departmentApprovalPending && el('a', { href: '/aprovacoes', class: 'small block' }, 'pedido pendente')) },
          { label: 'Papel', render: (user) => accountRoleLabel(user) },
          { label: 'Situação', render: (user) => accountTag(user.status) },
          { label: 'Desde', render: (user) => formatDate(user.createdAt) },
        ],
      }),
      pagination({ page: this.#page, totalPages, summary: plural(totalElements, 'conta', 'contas'), onChange: (page) => { this.#page = page; this.#list.reload() } }))
  }

  #openUser(user) {
    new UserDialog(this.context, user.id, () => this.#list.reload({ silent: true })).open('Conta')
  }
}
