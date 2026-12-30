// @ts-check
// "Todos os chamados" (administrador) ou "Chamados do setor" (coordenador).
import { errorMessage } from '../../api/ApiError.js'
import { el } from '../../core/dom.js'
import { formatAgo } from '../../core/format.js'
import { saveFile } from '../../ui/saveFile.js'
import { Segmented } from '../../ui/Segmented.js'
import { toaster } from '../../ui/toast.js'
import { priorityLabel, statusTag } from '../../ui/widgets.js'
import { statusOptions, TicketListView } from './TicketListView.js'

export class AllTicketsView extends TicketListView {
  path = '/todos-os-chamados'
  #assignees = []
  #status
  #exporting = false

  get heading() {
    const { session } = this
    const title = session.isAdmin ? 'Todos os chamados' : 'Chamados do setor'
    const subtitle = session.isAdmin
      ? 'Todos os chamados, de todos os setores, em qualquer situação.'
      : `Os chamados que ${session.user.departmentName} abriu ou recebeu.`
    return { title, subtitle, crumb: title }
  }

  get defaults() {
    const base = { status: '', categoryId: '', priorityId: '', assignee: '', orderBy: 'RECENT' }
    return this.session.isAdmin ? { ...base, originDepartmentId: '' } : { ...base, relation: 'BOTH' }
  }

  extraFilters() {
    const sector = this.session.isAdmin
      ? { id: 'originDepartmentId', label: 'Setor de origem', all: 'Todos', options: this.catalog.departments.map((item) => ({ value: item.id, label: item.name })) }
      : { id: 'relation', label: 'Relação', options: [{ value: 'BOTH', label: 'Abertos ou recebidos' }, { value: 'ORIGIN', label: 'Abertos pelo setor' }, { value: 'TARGET', label: 'Recebidos pelo setor' }] }
    return [
      // No computador a situação aparece como abas, acima da lista
      { id: 'status', label: 'Situação', all: 'Todas', options: statusOptions, mobileOnly: true },
      sector,
      { id: 'assignee', label: 'Responsável', all: 'Todos', options: [{ value: 'none', label: 'Sem responsável' }, ...this.#assignees.map((person) => ({ value: person.id, label: person.fullName }))] },
    ]
  }

  orderOptions() {
    return [...super.orderOptions(), { value: 'UPDATED', label: 'Atualizados recentemente' }]
  }

  async loadMoreOptions() {
    try {
      this.#assignees = await this.api.tickets.overviewAssignees()
    } catch {
      // Sem a lista, o filtro fica só com "Sem responsável"
    }
  }

  beforeList() {
    this.#status = new Segmented({
      label: 'Situação',
      options: this.#statusTabs(),
      value: '',
      signal: this.signal,
      onChange: (value) => { this.filters.update(this.filterDefinitions(), { status: value }); this.reset() },
    })
    return el('div', { class: 'desktop-only' }, this.#status.element)
  }

  #statusTabs(counts = null) {
    const label = (name, key) => (counts ? `${name} (${counts[key]})` : name)
    return [
      { value: '', label: label('Todos', 'all') },
      { value: 'OPEN', label: label('Abertos', 'OPEN') },
      { value: 'IN_PROGRESS', label: label('Em andamento', 'IN_PROGRESS') },
      { value: 'CLOSED', label: label('Encerrados', 'CLOSED') },
    ]
  }

  afterLoad(data) {
    this.#status.update(this.#statusTabs(data.statusCounts), this.filters.values.status)
    return data
  }

  fetch({ assignee, ...query }) {
    return this.api.tickets.overview({
      ...query,
      assigneeId: assignee && assignee !== 'none' ? assignee : undefined,
      unassigned: assignee === 'none' ? true : undefined,
    })
  }

  extraActions() {
    return [{ label: 'Exportar planilha', icon: 'download', run: () => this.#export() }]
  }

  async #export() {
    if (this.#exporting) return
    this.#exporting = true
    toaster.info('Gerando a planilha…')
    try {
      const file = await this.api.tickets.export()
      saveFile(file.blob, file.fileName || 'chamados.xlsx')
      toaster.success('Planilha baixada.')
    } catch (error) {
      toaster.error(errorMessage(error))
    } finally {
      this.#exporting = false
    }
  }

  columns() {
    return [
      { label: 'Título', main: true, render: (ticket) => this.titleCell(ticket) },
      { label: 'Situação', render: (ticket) => statusTag(ticket.status) },
      { label: 'Prioridade', render: (ticket) => priorityLabel(ticket.priority) },
      { label: 'Origem → destino', render: (ticket) => el('span', {}, `${ticket.originDepartment?.name ?? '—'} → ${ticket.targetDepartment?.name ?? '—'}`, el('span', { class: 'small muted block' }, ticket.requesterName)) },
      { label: 'Responsável', render: (ticket) => ticket.assigneeName ?? el('span', { class: 'muted' }, 'Sem responsável') },
      { label: 'Aberto', render: (ticket) => formatAgo(ticket.createdAt) },
    ]
  }
}
