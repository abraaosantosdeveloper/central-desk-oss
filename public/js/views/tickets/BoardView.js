// @ts-check
// "Meus atendimentos" como quadro. A situação muda pelas ações do chamado, não arrastando.
import { el } from '../../core/dom.js'
import { LIMITS, ticketCode } from '../../core/domain.js'
import { daysAgo, formatAgo } from '../../core/format.js'
import { avatar, categoryLabel, link, priorityLabel, tag } from '../../ui/widgets.js'
import { View } from '../View.js'
import { viewTabs } from './viewTabs.js'

export class BoardView extends View {
  render() {
    const board = this.region({
      shape: 'card',
      count: 4,
      load: async () => {
        const [progress, done] = await Promise.all([
          this.api.tickets.list('assigned', { status: 'IN_PROGRESS', orderBy: 'PRIORITY', size: 50 }),
          this.api.tickets.list('assigned', { status: 'CLOSED', orderBy: 'RECENT', size: 20 }),
        ])
        const limit = daysAgo(LIMITS.reopenDays).getTime()
        return { progress: progress.content, total: progress.totalElements, closed: done.content.filter((ticket) => new Date(ticket.updatedAt ?? ticket.createdAt).getTime() >= limit) }
      },
      render: ({ progress, total, closed }) => el('div', { class: 'board' },
        this.#column(tag('Em andamento', 'progress'), total, progress, ['Nada com você agora. ', link('/fila', 'Ver a fila')], false),
        this.#column(tag('Encerrados', 'closed'), `últimos ${LIMITS.reopenDays} dias · ${closed.length}`, closed, [`Nenhum encerramento nos últimos ${LIMITS.reopenDays} dias.`], true)),
    })
    this.live(board)
    return this.page(
      this.header({ title: 'Meus atendimentos', subtitle: 'Os chamados que estão com você.', crumbs: [{ label: 'Meus atendimentos' }], live: true }),
      viewTabs(this.session, '/atendimentos'),
      board.element)
  }

  #column(title, count, tickets, empty, closed) {
    return el('section', { class: 'board__column' },
      el('h2', { class: 'board__title' }, title, el('span', { class: 'small muted' }, count)),
      !tickets.length && el('p', { class: 'small muted' }, ...empty),
      ...tickets.map((ticket) => {
        const when = formatAgo(ticket.updatedAt ?? ticket.createdAt)
        return el('a', { class: closed ? 'ticket-card is-closed' : 'ticket-card', href: `/chamados/${ticket.id}` },
          el('strong', {}, ticket.title),
          el('span', { class: 'ticket-card__meta' }, ticketCode(ticket), categoryLabel(ticket.category), closed ? `Encerrado ${when}` : priorityLabel(ticket.priority)),
          el('span', { class: 'ticket-card__meta' }, avatar(ticket.requesterName, 22),
            el('span', { class: 'truncate' }, `${ticket.requesterName} · ${ticket.originDepartment?.name ?? '—'}`), !closed && el('span', {}, when)))
      }))
  }
}
