// @ts-check
import { el } from '../../core/dom.js'
import { formatWaiting, plural } from '../../core/format.js'
import { categoryLabel, priorityLabel } from '../../ui/widgets.js'
import { TicketListView } from './TicketListView.js'

export class QueueView extends TicketListView {
  path = '/fila'
  emptyText = 'A fila está vazia. Chamados novos aparecem aqui em até um minuto.'

  get heading() {
    return { title: 'Fila de atendimento', subtitle: `Pedidos de suporte de todos os setores, destinados a ${this.context.config.supportTeamName}.`, crumb: 'Fila de atendimento' }
  }

  get defaults() {
    return { categoryId: '', priorityId: '', departmentId: '', orderBy: 'PRIORITY' }
  }

  extraFilters() {
    return [{ id: 'departmentId', label: 'Departamento', all: 'Todos', options: this.catalog.departments.map((item) => ({ value: item.id, label: item.name })) }]
  }

  fetch(query) {
    return this.api.tickets.list('queue', query)
  }

  summary(total) {
    const order = this.filters.values.orderBy === 'PRIORITY' ? ' · por prioridade e, no empate, o mais antigo' : ''
    return `${plural(total, 'chamado', 'chamados')} na fila${order}`
  }

  columns() {
    return [
      { label: 'Título', main: true, render: (ticket) => this.titleCell(ticket) },
      { label: 'Categoria', render: (ticket) => categoryLabel(ticket.category) },
      { label: 'Prioridade', render: (ticket) => priorityLabel(ticket.priority) },
      { label: 'Solicitante', render: (ticket) => el('span', {}, ticket.requesterName, el('span', { class: 'small muted block' }, ticket.originDepartment?.name ?? '—')) },
      { label: 'Na fila há', render: (ticket) => formatWaiting(ticket.createdAt) },
      { label: 'Ação', actions: true, render: (ticket) => this.assignButton(ticket) },
    ]
  }
}
