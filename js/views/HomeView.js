// @ts-check
import { el, icon, replace } from '../core/dom.js'
import { ticketCode } from '../core/domain.js'
import { formatAgo, formatToday, greeting, plural } from '../core/format.js'
import { ActionBar } from '../ui/actions.js'
import { avatar, callout, link, priorityLabel, section, stateBox, statusTag } from '../ui/widgets.js'
import { View } from './View.js'

// Iguais às do menu e das listas, para a resposta ser reaproveitada
const RECENT = { orderBy: 'RECENT', size: 20 }
const MY_WORK = { status: 'IN_PROGRESS', orderBy: 'PRIORITY', size: 5 }
const firstFive = (page) => ({ ...page, content: page.content.slice(0, 5) })

export class HomeView extends View {
  render() {
    const { session, api, context } = this
    const stats = this.region({
      shape: 'card',
      count: 4,
      load: () => this.#stats(),
      render: (items) => el('div', { class: 'stats' }, ...items.map((item) => el('a', { class: 'stat', href: item.href },
        el('span', { class: 'small muted' }, item.label), el('strong', { class: 'stat__value' }, item.value), el('span', { class: item.danger ? 'small stat__danger' : 'small muted' }, item.note)))),
    })
    const list = (load, [message, href, label]) => this.region({
      count: 3,
      load,
      render: (page) => page.content.length
        ? el('ul', { class: 'rows', role: 'list' }, ...page.content.map((ticket) => el('li', {}, el('a', { class: 'row-link', href: `/chamados/${ticket.id}` },
          el('span', { class: 'muted small' }, ticketCode(ticket)), el('span', { class: 'row-link__title' }, ticket.title),
          statusTag(ticket.status), priorityLabel(ticket.priority), el('span', { class: 'muted small' }, formatAgo(ticket.updatedAt ?? ticket.createdAt))))))
        : stateBox(message, link(href, label, 'btn')),
    })

    const mine = list(async () => firstFive(await api.tickets.list('mine', RECENT)), ['Você ainda não abriu chamados.', '/chamados/novo', 'Abrir o primeiro'])
    const assigned = session.canHandle ? list(() => api.tickets.list('assigned', MY_WORK), ['Nenhum chamado com você agora.', '/fila', 'Ver a fila']) : null

    const notices = el('div', { class: 'stack' })
    const activity = el('div')
    const drawSide = () => {
      const { pendingApprovals, items } = context.activity
      replace(notices,
        session.isAdmin && pendingApprovals > 0 && callout('info', 'info', `${plural(pendingApprovals, 'pedido aguarda', 'pedidos aguardam')} sua aprovação para entrar em ${context.config.supportTeamName}. `, link('/aprovacoes', 'Revisar pedidos')),
        session.user?.departmentApprovalPending && callout('info', 'clock', `Seu pedido para entrar em ${context.config.supportTeamName} aguarda um administrador. Enquanto isso, você já pode abrir chamados.`))
      replace(activity, items.length
        ? el('ol', { class: 'feed', role: 'list' }, ...items.slice(0, 5).map((item) => el('li', {},
          item.actor ? avatar(item.actor) : el('span', { class: 'feed__icon' }, icon('bell', 14)),
          el('div', {}, el('p', {}, item.actor && el('strong', {}, item.actor), ` ${item.text} `, link(item.href, item.linkLabel)), el('span', { class: 'small muted' }, formatAgo(item.at))))))
        : el('p', { class: 'small muted' }, 'Nada novo desde que você entrou. A lista é atualizada a cada minuto.'))
    }
    context.activity.changes.subscribe(drawSide, this.signal)
    drawSide()
    this.live(stats, mine, ...(assigned ? [assigned] : []))

    const actions = new ActionBar(this.signal, [{ label: 'Novo chamado', icon: 'plus', primary: true, run: () => context.router.go('/chamados/novo') }])
    return this.page(
      this.header({ title: `${greeting()}, ${session.user.fullName.split(/\s+/)[0]}`, subtitle: formatToday(), actions: actions.element, live: true }),
      notices,
      stats.element,
      el('div', { class: 'split' },
        el('div', { class: 'split__main' },
          assigned && section('Meus atendimentos', assigned.element, link('/atendimentos', 'Abrir quadro')),
          section('Abertos por mim', mine.element, link('/chamados', 'Ver todos'))),
        el('aside', { class: 'split__side' }, section('Atividade', activity, link('/notificacoes', 'Ver tudo')))))
  }

  async #stats() {
    const { api, session } = this
    const total = async (kind, query) => (await api.tickets.list(kind, { ...query, size: 1 })).totalElements
    // O total dos meus chamados vem na própria lista; só a divisão por situação precisa de consulta
    const [all, open, closed] = await Promise.all([
      api.tickets.list('mine', RECENT).then((page) => page.totalElements),
      ...['OPEN', 'CLOSED'].map((status) => total('mine', { status })),
    ])
    const items = [
      { label: 'Abertos por mim', value: all - closed, note: `${open} aguardando atendimento`, href: '/chamados' },
      { label: 'Meus chamados encerrados', value: closed, note: 'reabertura em até 7 dias', href: '/chamados?status=CLOSED' },
    ]
    if (!session.canHandle) return items
    const [assigned, critical, queue] = await Promise.all([api.tickets.list('assigned', MY_WORK).then((page) => page.totalElements), total('queue', { priorityId: 4 }), api.tickets.queueCount()])
    return [
      { label: 'Na fila', value: queue.openCount, note: critical ? plural(critical, 'crítico', 'críticos') : 'nenhum crítico', danger: critical > 0, href: '/fila' },
      { label: 'Comigo, em andamento', value: assigned, note: 'ordenados por prioridade', href: '/atendimentos' },
      ...items,
    ]
  }
}
