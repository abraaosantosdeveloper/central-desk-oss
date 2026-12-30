// @ts-check
import { Emitter } from '../core/Emitter.js'
import { ticketCode } from '../core/domain.js'

// Contadores do menu e notificações desta aba. A API não guarda notificações: elas nascem da comparação
// entre uma consulta e a anterior.

const MAX_ITEMS = 100

export class Activity {
  queueOpen = 0
  pendingApprovals = 0
  items = []
  /** Chamados que chegaram à fila desde que a aba foi aberta. */
  newTickets = new Set()
  changes = new Emitter()
  #api
  #session
  #seen = { queue: null, mine: null, approvals: null }
  #nextId = 1

  /**
   * @param {import('../api/Api.js').Api} api
   * @param {import('./Session.js').Session} session
   */
  constructor(api, session) {
    this.#api = api
    this.#session = session
  }

  get unread() {
    return this.items.filter((item) => !item.read).length
  }

  async sync() {
    if (!this.#session.authenticated || this.#session.mustChangePassword) return
    await Promise.allSettled([this.#syncQueue(), this.#syncMine(), this.#syncApprovals()])
    this.changes.emit(this)
  }

  markRead(id) {
    this.items = this.items.map((item) => (item.id === id ? { ...item, read: true } : item))
    this.changes.emit(this)
  }

  markAllRead(category) {
    this.items = this.items.map((item) => (!category || item.category === category ? { ...item, read: true } : item))
    this.changes.emit(this)
  }

  forgetNew(ticketId) {
    this.newTickets.delete(ticketId)
  }

  reset() {
    this.queueOpen = 0
    this.pendingApprovals = 0
    this.items = []
    this.newTickets.clear()
    this.#seen = { queue: null, mine: null, approvals: null }
  }

  async #syncQueue() {
    if (!this.#session.canHandle) return
    const [{ openCount }, page] = await Promise.all([this.#api.tickets.queueCount(), this.#api.tickets.list('queue', { orderBy: 'RECENT', size: 20 })])
    this.queueOpen = openCount
    const before = this.#seen.queue
    this.#seen.queue = new Set([...(before ?? []), ...page.content.map((ticket) => ticket.id)])
    if (!before) return
    for (const ticket of page.content) {
      if (before.has(ticket.id)) continue
      this.newTickets.add(ticket.id)
      if (ticket.requesterId === this.#session.user.id) continue
      this.#push({ category: 'TICKETS', actor: ticket.requesterName, text: `abriu ${ticketCode(ticket)} ${ticket.title}`, href: `/chamados/${ticket.id}`, linkLabel: 'Ver chamado' })
    }
  }

  async #syncMine() {
    const page = await this.#api.tickets.list('mine', { orderBy: 'RECENT', size: 20 })
    const before = this.#seen.mine
    this.#seen.mine = new Map(page.content.map((ticket) => [ticket.id, ticket]))
    for (const ticket of page.content) {
      const old = before?.get(ticket.id)
      if (!old || (old.status === ticket.status && old.assigneeId === ticket.assigneeId)) continue
      const text = ticket.status === 'CLOSED' ? 'foi encerrado' : ticket.status === 'OPEN' ? 'voltou para a fila' : `está com ${ticket.assigneeName}`
      this.#push({ category: 'TICKETS', actor: '', text: `Seu chamado ${ticketCode(ticket)} ${text}`, href: `/chamados/${ticket.id}`, linkLabel: 'Ver chamado' })
    }
  }

  async #syncApprovals() {
    if (!this.#session.isAdmin) return
    const requests = await this.#api.admin.departmentRequests()
    this.pendingApprovals = requests.length
    const before = this.#seen.approvals
    this.#seen.approvals = new Set(requests.map((request) => request.id))
    if (!before) return
    for (const request of requests.filter((item) => !before.has(item.id))) {
      this.#push({ category: 'ADMINISTRATION', actor: request.userName, text: 'pediu para entrar no setor de atendimento', href: '/aprovacoes', linkLabel: 'Revisar pedido' })
    }
  }

  #push(item) {
    this.items = [{ ...item, id: this.#nextId++, read: false, at: new Date().toISOString() }, ...this.items].slice(0, MAX_ITEMS)
  }
}
