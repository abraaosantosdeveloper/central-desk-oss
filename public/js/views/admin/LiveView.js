// @ts-check
// Painel ao vivo: números de agora e totais dos últimos 12 meses, consultados a cada minuto.
import { el, replace } from '../../core/dom.js'
import { daysAgo, formatClock, formatNumber, isoDay, plural } from '../../core/format.js'
import { ActionBar } from '../../ui/actions.js'
import { bars } from '../../ui/charts.js'
import { section } from '../../ui/widgets.js'
import { View } from '../View.js'

const DETAILS_MS = 5 * 60_000

export class LiveView extends View {
  #details
  #events = []
  #feed = el('div', { 'aria-live': 'polite' })
  #previous = null

  render() {
    const dashboard = this.region({ shape: 'card', count: 6, load: () => this.#load(), render: (data) => this.#content(data) })
    this.live(dashboard)
    this.#drawFeed()
    const actions = new ActionBar(this.signal, [{ label: 'Tela cheia', icon: 'monitor', run: () => this.#fullscreen() }])
    const scope = this.session.isAdmin ? 'em todos os setores' : `de ${this.session.user.departmentName} (abertos ou recebidos)`
    return this.page(
      this.header({ title: 'Painel ao vivo', subtitle: `Situação dos chamados agora, ${scope}.`, crumbs: [{ label: 'Painel ao vivo' }], actions: actions.element, live: true }),
      dashboard.element,
      section('Agora há pouco', this.#feed))
  }

  /** A cada minuto vai só o resumo; o detalhe é refeito quando os totais mudam ou envelhece. */
  async #load() {
    const { statusCounts } = await this.api.tickets.overview({ size: 1 })
    const key = JSON.stringify(statusCounts)
    if (!this.#details || this.#details.key !== key || Date.now() - this.#details.at > DETAILS_MS) {
      this.#details = { key, at: Date.now(), data: await this.#loadDetails() }
    }
    this.#log(statusCounts)
    return { counts: statusCounts, ...this.#details.data }
  }

  async #loadDetails() {
    const priorities = [...await this.context.catalog.priorities()].reverse()
    const [metrics, ...open] = await Promise.all([
      this.api.tickets.metrics({ from: isoDay(daysAgo(365)), to: isoDay(new Date()) }),
      ...priorities.map((priority) => this.api.tickets.overview({ status: 'OPEN', priorityId: priority.id, size: 1 })),
    ])
    return {
      groups: [...(this.session.isAdmin ? metrics.byOriginDepartment : metrics.byCategory)].sort((a, b) => b.count - a.count),
      busy: metrics.byAssignee.filter((person) => person.inProgress > 0).length,
      queue: priorities.map((priority, index) => ({ label: priority.label, count: open[index].totalElements })),
    }
  }

  /** Sem tempo real: os acontecimentos vêm da diferença entre duas consultas. */
  #log(counts) {
    const before = this.#previous
    this.#previous = counts
    if (!before) return
    const events = [
      counts.all > before.all && plural(counts.all - before.all, 'chamado novo', 'chamados novos'),
      counts.CLOSED > before.CLOSED && plural(counts.CLOSED - before.CLOSED, 'chamado encerrado', 'chamados encerrados'),
      counts.IN_PROGRESS > before.IN_PROGRESS && plural(counts.IN_PROGRESS - before.IN_PROGRESS, 'chamado entrou em atendimento', 'chamados entraram em atendimento'),
    ].filter(Boolean)
    if (!events.length) return
    this.#events = [...events.map((text) => ({ text, at: Date.now() })), ...this.#events].slice(0, 8)
    this.#drawFeed()
  }

  #drawFeed() {
    replace(this.#feed, this.#events.length
      ? el('ol', { class: 'timeline' }, ...this.#events.map((event) => el('li', {}, el('strong', {}, event.text), el('span', { class: 'small muted' }, formatClock(event.at)))))
      : el('p', { class: 'small muted' }, 'As mudanças aparecem aqui conforme forem acontecendo.'))
  }

  #content({ counts, groups, busy, queue }) {
    const stat = (label, value, note) => el('div', { class: 'stat' }, el('span', { class: 'small muted' }, label), el('strong', { class: 'stat__value stat__value--big' }, formatNumber(value)), el('span', { class: 'small muted' }, note))
    return el('div', { class: 'stack' },
      el('div', { class: 'stats' },
        stat('Chamados em aberto', counts.OPEN, 'aguardando alguém assumir'),
        stat('Em andamento', counts.IN_PROGRESS, busy ? `com ${plural(busy, 'atendente', 'atendentes')}` : 'ninguém atendendo agora'),
        stat('Total de chamados', counts.all, `${formatNumber(counts.CLOSED)} encerrados`)),
      el('div', { class: 'columns' },
        section(this.session.isAdmin ? 'Chamados por setor (12 meses)' : 'Chamados por categoria (12 meses)', groups.length ? bars(groups) : el('p', { class: 'small muted' }, 'Nenhum chamado no período.')),
        section('Em aberto, por prioridade', bars(queue))))
  }

  async #fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen?.()
  }
}
