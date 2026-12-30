// @ts-check
import { errorMessage } from '../../api/ApiError.js'
import { el, replace } from '../../core/dom.js'
import { reopenDeadline, ticketCode, withinReopenWindow } from '../../core/domain.js'
import { formatDate, formatDateTime, formatDuration } from '../../core/format.js'
import { ActionBar } from '../../ui/actions.js'
import { toaster } from '../../ui/toast.js'
import { avatar, callout, categoryLabel, definitions, link, priorityLabel, section, statusTag } from '../../ui/widgets.js'
import { View } from '../View.js'
import { Conversation } from './Conversation.js'
import { TicketDialogs } from './TicketDialogs.js'

export class TicketDetailView extends View {
  #actions
  #conversation
  #ticket
  #dialogs
  #busy = false

  render() {
    const { id } = this.params
    this.#actions = new ActionBar(this.signal)
    this.#conversation = new Conversation(this, id)
    this.#conversation.element.hidden = true
    this.#dialogs = new TicketDialogs({ api: this.api, catalog: this.context.catalog }, (ticket) => this.#updated(ticket))
    this.#ticket = this.region({ count: 6, load: () => this.api.tickets.get(id), render: (ticket) => this.#content(ticket) })
    this.context.activity.forgetNew(id)
    this.live(this.#ticket, this.#conversation.region)

    return this.page(
      this.header({ title: 'Chamado', crumbs: [{ label: 'Meus chamados', href: '/chamados' }, { label: 'Detalhe' }], actions: this.#actions.element, back: true, live: true }),
      this.#ticket.element,
      this.#conversation.element)
  }

  #updated(ticket) {
    if (ticket) this.#ticket.set(ticket)
    else this.#ticket.reload({ silent: true })
    this.#conversation.region.reload({ silent: true })
  }

  #actionsFor(ticket) {
    const { session } = this
    const isRequester = ticket.requesterId === session.user.id
    const isAssignee = ticket.assigneeId === session.user.id
    const closed = ticket.status === 'CLOSED'
    const canAssume = ticket.status === 'OPEN' && session.canHandle && (!isRequester || session.canTakeOwn)
    const canClose = !closed && session.canHandle && (!isRequester || isAssignee)
    return [
      canAssume && { label: 'Assumir chamado', icon: 'userCheck', primary: true, neutral: true, run: () => this.#assume(ticket) },
      canClose && { label: 'Encerrar chamado', icon: 'check', primary: !canAssume, run: () => this.#dialogs.close(ticket) },
      !closed && session.canHandle && (isAssignee || session.isAdmin) && { label: 'Reatribuir', icon: 'reassign', run: () => this.#dialogs.reassign(ticket) },
      isRequester && ticket.status === 'OPEN' && { label: 'Editar', icon: 'edit', run: () => this.#dialogs.edit(ticket) },
      closed && (isRequester || session.isAdmin) && withinReopenWindow(ticket.closedAt) && { label: 'Reabrir chamado', icon: 'reopen', primary: true, run: () => this.#dialogs.reopen(ticket) },
    ].filter(Boolean)
  }

  async #assume(ticket) {
    if (this.#busy) return
    this.#busy = true
    try {
      this.#updated(await this.api.tickets.assign(ticket.id))
      toaster.success('Você assumiu o chamado.')
    } catch (error) {
      toaster.error(errorMessage(error))
      this.#updated(null)
    } finally {
      this.#busy = false
    }
  }

  #content(ticket) {
    const { session } = this
    const isRequester = ticket.requesterId === session.user.id
    const closed = ticket.status === 'CLOSED'
    this.#actions.set(this.#actionsFor(ticket))
    this.#conversation.element.hidden = false
    this.#conversation.sync(ticket)
    document.title = `${ticketCode(ticket)} ${ticket.title} · CentralDesk`
    const heading = this.#ticket.element.closest('.page')?.querySelector('h1')
    if (heading) heading.textContent = ticket.title

    const person = (name, note) => el('span', { class: 'person' }, avatar(name, 22), name, note && el('span', { class: 'muted' }, note))
    const timeline = [
      { label: `Aberto por ${ticket.requesterName}`, at: ticket.createdAt },
      ticket.assignedAt && ticket.assigneeName && { label: `Com ${ticket.assigneeName}`, at: ticket.assignedAt },
      ticket.closedAt && { label: `Encerrado por ${ticket.closedByName ?? '—'}`, at: ticket.closedAt },
    ].filter(Boolean).reverse()
    const taken = ticket.assignedAt ? ` · assumido em ${formatDuration(new Date(ticket.assignedAt).getTime() - new Date(ticket.createdAt).getTime())}` : ''
    const details = el('div', { class: 'stack' })
    replace(details,
      el('p', { class: 'small muted' }, `Chamado ${ticketCode(ticket)}`),
      definitions([
        ['Situação', statusTag(ticket.status)],
        ['Prioridade', priorityLabel(ticket.priority)],
        ['Categoria', categoryLabel(ticket.category)],
        ['Setor de destino', ticket.targetDepartment?.name ?? '—'],
        ['Solicitante', person(ticket.requesterName, `${isRequester ? '(você) ' : ''}· ${ticket.originDepartment?.name ?? '—'}`)],
        ['Responsável', ticket.assigneeName ? person(ticket.assigneeName, ticket.assigneeId === session.user.id ? '(você)' : '') : el('span', { class: 'muted' }, 'Ninguém ainda: o chamado está na fila')],
        ['Aberto em', `${formatDateTime(ticket.createdAt)}${taken}`],
      ]),
      isRequester && ticket.status === 'OPEN' && session.canHandle && !session.canTakeOwn && callout('info', 'info', 'Você abriu este chamado, então outra pessoa da equipe precisa assumi-lo.'),
      section('Descrição', el('p', { class: 'pre' }, ticket.description)),
      closed && el('section', { class: 'section resolution' },
        el('h2', {}, 'Resolução'),
        el('p', { class: 'pre' }, ticket.resolution || 'Encerrado sem registro do que foi feito.'),
        el('p', { class: 'small muted' }, `Encerrado por ${ticket.closedByName ?? '—'} em ${ticket.closedAt ? formatDateTime(ticket.closedAt) : '—'}`,
          withinReopenWindow(ticket.closedAt) && ` · pode ser reaberto até ${formatDate(reopenDeadline(ticket.closedAt).toISOString())}`)))

    return el('div', { class: 'split' },
      el('div', { class: 'split__main' }, details),
      el('aside', { class: 'split__side' },
        section('Linha do tempo', el('ol', { class: 'timeline' }, ...timeline.map((event) => el('li', {}, el('strong', {}, event.label), el('span', { class: 'small muted' }, formatDateTime(event.at)))))),
        session.canHandle && link('/fila', 'Voltar para a fila')))
  }
}
