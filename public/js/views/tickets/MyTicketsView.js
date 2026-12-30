// @ts-check
import { el } from '../../core/dom.js'
import { formatAgo } from '../../core/format.js'
import { categoryLabel, priorityLabel, statusTag } from '../../ui/widgets.js'
import { statusOptions, TicketListView } from './TicketListView.js'

export class MyTicketsView extends TicketListView {
  path = '/chamados'
  emptyText = 'Você ainda não abriu chamados.'

  get heading() {
    return { title: 'Meus chamados', subtitle: `Os pedidos de suporte que você abriu para ${this.context.config.supportTeamName}.`, crumb: 'Meus chamados' }
  }

  get defaults() {
    const status = this.query.get('status') ?? ''
    return { status, categoryId: '', priorityId: '', orderBy: 'RECENT' }
  }

  extraFilters() {
    return [{ id: 'status', label: 'Situação', all: 'Todas', options: statusOptions }]
  }

  fetch(query) {
    return this.api.tickets.list('mine', query)
  }

  columns() {
    return [
      { label: 'Título', main: true, render: (ticket) => this.titleCell(ticket) },
      { label: 'Situação', render: (ticket) => statusTag(ticket.status) },
      { label: 'Prioridade', render: (ticket) => priorityLabel(ticket.priority) },
      { label: 'Categoria', render: (ticket) => categoryLabel(ticket.category) },
      { label: 'Responsável', render: (ticket) => ticket.assigneeName ?? el('span', { class: 'muted' }, 'Na fila') },
      { label: 'Atualizado', render: (ticket) => formatAgo(ticket.updatedAt ?? ticket.createdAt) },
    ]
  }
}
