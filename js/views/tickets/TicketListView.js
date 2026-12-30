// @ts-check
// Base das três listas de chamados. Cada subclasse diz o que muda: título, colunas, filtros e consulta.
import { errorMessage } from '../../api/ApiError.js'
import { el, icon } from '../../core/dom.js'
import { STATUS_LABELS, ticketCode } from '../../core/domain.js'
import { plural } from '../../core/format.js'
import { ActionBar } from '../../ui/actions.js'
import { FilterBar } from '../../ui/filters.js'
import { SearchBox } from '../../ui/SearchBox.js'
import { pagination, table } from '../../ui/table.js'
import { toaster } from '../../ui/toast.js'
import { button, stateBox, tag } from '../../ui/widgets.js'
import { View } from '../View.js'
import { viewTabs } from './viewTabs.js'

const PAGE_SIZE = 20

export const statusOptions = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))

export class TicketListView extends View {
  path = ''
  emptyText = 'Nenhum chamado por aqui.'
  catalog = { categories: [], priorities: [], departments: [] }
  pageIndex = 0
  search = ''
  filters
  list
  assigning = false

  /** @returns {{ title: string, subtitle: string, crumb: string }} */
  get heading() { throw new Error('Defina o cabeçalho da lista') }
  /** Valores iniciais dos filtros. @returns {Record<string, string>} */
  get defaults() { return { categoryId: '', priorityId: '', orderBy: 'RECENT' } }
  /** @returns {import('../../ui/table.js').Column[]} */
  columns() { throw new Error('Defina as colunas da lista') }
  /** @returns {Promise<any>} */
  fetch(query) { throw new Error(`Defina a consulta da lista (${query})`) }
  extraFilters() { return [] }
  extraActions() { return [] }
  summary(total) { return plural(total, 'chamado', 'chamados') }

  /** @returns {import('../../ui/filters.js').Filter[]} */
  filterDefinitions() {
    return [
      { id: 'categoryId', label: 'Categoria', all: 'Todas', options: this.catalog.categories.map((item) => ({ value: item.id, label: item.label })) },
      { id: 'priorityId', label: 'Prioridade', all: 'Todas', options: this.catalog.priorities.map((item) => ({ value: String(item.id), label: item.label })) },
      ...this.extraFilters(),
      { id: 'orderBy', label: 'Ordem', icon: 'sort', options: this.orderOptions() },
    ]
  }

  orderOptions() {
    return [{ value: 'RECENT', label: 'Mais recentes primeiro' }, { value: 'PRIORITY', label: 'Mais urgentes primeiro' }]
  }

  render() {
    const { title, subtitle, crumb } = this.heading
    this.list = this.region({ count: 8, load: () => this.#load(), render: (data) => this.#content(data) })
    this.filters = new FilterBar({ filters: this.filterDefinitions(), values: this.defaults, signal: this.signal, onChange: () => this.reset(), prepare: () => this.loadOptions() })
    const searchBox = new SearchBox({ label: 'Buscar chamados', placeholder: 'Buscar por título ou #número', signal: this.signal, onSearch: (value) => { this.search = value; this.reset() } })
    const actions = new ActionBar(this.signal, [
      { label: 'Novo chamado', icon: 'plus', primary: true, run: () => this.context.router.go('/chamados/novo') },
      ...this.extraActions(),
    ])
    this.live(this.list)
    if (this.query.has('busca')) requestAnimationFrame(() => searchBox.focus())

    return this.page(
      this.header({ title, subtitle, crumbs: [{ label: crumb }], actions: actions.element, live: true }),
      viewTabs(this.session, this.path),
      this.beforeList(),
      el('div', { class: 'toolbar' }, searchBox.element, this.filters.element),
      this.list.element)
  }

  beforeList() { return null }

  /** Volta à primeira página e consulta de novo. */
  reset() {
    this.pageIndex = 0
    this.list.reload()
  }

  /** Listas dos filtros, buscadas só quando o funil é aberto. Se falharem, a tela continua funcionando sem elas. */
  async loadOptions() {
    const { catalog } = this.context
    const load = (name, request) => request.then((items) => { this.catalog[name] = items }, () => {})
    await Promise.all([load('categories', catalog.categories()), load('priorities', catalog.priorities()), load('departments', catalog.departments()), this.loadMoreOptions()])
    if (!this.signal.aborted) this.filters.update(this.filterDefinitions())
  }

  async loadMoreOptions() {}

  async #load() {
    const values = this.filters.values
    const data = await this.fetch({ q: this.search, page: this.pageIndex, size: PAGE_SIZE, ...values })
    this.afterLoad(data)
    // Os "novos" entram na comparação para a marca aparecer na atualização silenciosa
    return { ...data, fresh: data.content.filter((item) => this.context.activity.newTickets.has(item.id)).map((item) => item.id) }
  }

  afterLoad(data) { return data }

  #content({ content, totalPages, totalElements, fresh }) {
    if (!content.length) {
      const filtered = this.search || this.filters.changed > 0
      return stateBox(filtered ? 'Nenhum chamado com esses filtros.' : this.emptyText)
    }
    return el('div', { class: 'stack' },
      table({ caption: this.heading.crumb, columns: this.columns(), rows: content, rowClass: (row) => (fresh.includes(row.id) && row.status === 'OPEN' ? 'is-new' : '') }),
      pagination({ page: this.pageIndex, totalPages, summary: this.summary(totalElements), onChange: (page) => { this.pageIndex = page; this.list.reload() } }))
  }

  titleCell(ticket) {
    const fresh = this.context.activity.newTickets.has(ticket.id) && ticket.status === 'OPEN'
    return el('span', { class: 'cell-title' },
      el('a', { href: `/chamados/${ticket.id}`, title: ticket.title }, ticket.title),
      fresh && tag('NOVO', 'new'),
      el('span', { class: 'small muted' }, ticketCode(ticket)))
  }

  assignButton(ticket) {
    const own = ticket.requesterId === this.session.user.id
    if (own && !this.session.canTakeOwn) return el('span', { class: 'small muted' }, 'Aberto por você')
    const element = button('Assumir', () => { this.#assign(ticket, element) }, '', 'userCheck')
    element.setAttribute('aria-label', `Assumir ${ticketCode(ticket)}`)
    return element
  }

  async #assign(ticket, element) {
    if (this.assigning) return
    this.assigning = true
    element.disabled = true
    element.textContent = 'Assumindo…'
    element.classList.add('is-busy')
    try {
      await this.api.tickets.assign(ticket.id)
      this.context.activity.forgetNew(ticket.id)
      toaster.success(`Você assumiu ${ticketCode(ticket)}.`)
      this.context.router.go(`/chamados/${ticket.id}`)
    } catch (error) {
      toaster.error(errorMessage(error))
      element.disabled = false
      element.replaceChildren(icon('userCheck', 16), 'Assumir')
      element.classList.remove('is-busy')
      this.list.reload()
    } finally {
      this.assigning = false
    }
  }
}
