// @ts-check
// Métricas do atendimento. Administrador filtra por setor; coordenador vê só o próprio (a API trava).
import { errorMessage } from '../../api/ApiError.js'
import { el } from '../../core/dom.js'
import { daysAgo, formatAgo, formatDate, formatNumber, formatSeconds, isoDay, plural } from '../../core/format.js'
import { ActionBar } from '../../ui/actions.js'
import { columnChart } from '../../ui/charts.js'
import { FilterBar } from '../../ui/filters.js'
import { saveFile } from '../../ui/saveFile.js'
import { table } from '../../ui/table.js'
import { toaster } from '../../ui/toast.js'
import { section, stateBox } from '../../ui/widgets.js'
import { View } from '../View.js'

const PERIODS = [{ value: '7', label: 'Últimos 7 dias' }, { value: '30', label: 'Últimos 30 dias' }, { value: '90', label: 'Últimos 90 dias' }, { value: '365', label: 'Últimos 12 meses' }]

export class MetricsView extends View {
  #filters
  #departments = []

  render() {
    const dashboard = this.region({ shape: 'card', count: 6, load: () => this.#load(), render: (data) => this.#content(data) })
    this.#filters = new FilterBar({ filters: this.#definitions(), values: { period: '30', originDepartmentId: '' }, signal: this.signal, onChange: () => dashboard.reload(), prepare: () => this.#loadDepartments() })
    this.live(dashboard)
    const actions = new ActionBar(this.signal, [{ label: 'Exportar planilha', icon: 'download', run: () => this.#export() }])
    return this.page(
      this.header({ title: 'Métricas', subtitle: `Desempenho do atendimento de ${this.context.config.supportTeamName}.`, crumbs: [{ label: 'Métricas' }], actions: actions.element, live: true }),
      el('div', { class: 'toolbar' }, this.#filters.element),
      dashboard.element)
  }

  async #loadDepartments() {
    if (!this.session.isAdmin) return
    try {
      this.#departments = await this.context.catalog.departments()
      this.#filters.update(this.#definitions())
    } catch {
      // Sem a lista, o filtro de setor fica só com "Todos"
    }
  }

  #definitions() {
    const sector = { id: 'originDepartmentId', label: 'Setor de origem', all: 'Todos', options: this.#departments.map((item) => ({ value: item.id, label: item.name })) }
    return [{ id: 'period', label: 'Período', icon: 'calendar', showValue: true, options: PERIODS }, ...(this.session.isAdmin ? [sector] : [])]
  }

  async #load() {
    const { period, originDepartmentId } = this.#filters.values
    const data = await this.api.tickets.metrics({ from: isoDay(daysAgo(Number(period) - 1)), to: isoDay(new Date()), originDepartmentId: this.session.isAdmin ? originDepartmentId : undefined })
    // generatedAt muda a cada consulta e faria a tela ser redesenhada à toa
    delete data.generatedAt
    return data
  }

  /** Comparação com o período anterior (menos tempo é melhor). */
  #compare(current, previous, fallback) {
    if (current === null || previous === null || !previous) return { text: fallback, tone: 'muted' }
    const diff = current - previous
    if (Math.abs(diff) < 60) return { text: 'igual ao período anterior', tone: 'muted' }
    return { text: `${formatSeconds(Math.abs(diff))} ${diff < 0 ? 'mais rápido' : 'mais lento'} que o período anterior`, tone: diff < 0 ? 'stat__good' : 'stat__danger' }
  }

  /** Por dia até 31 dias; acima disso, somado por semana. */
  #series(days) {
    const short = (iso) => iso.split('-').slice(1).reverse().join('/')
    if (days.length <= 31) return days.map((day) => ({ label: short(day.date), opened: day.opened, closed: day.closed }))
    const weeks = []
    days.forEach((day, index) => {
      if (index % 7 === 0) weeks.push({ label: short(day.date), opened: 0, closed: 0 })
      weeks[weeks.length - 1].opened += day.opened
      weeks[weeks.length - 1].closed += day.closed
    })
    return weeks
  }

  #content(data) {
    const { summary, previousSummary, now } = data
    const stat = (label, value, note, tone = 'muted') => el('div', { class: 'stat' }, el('span', { class: 'small muted' }, label), el('strong', { class: 'stat__value' }, value), el('span', { class: `small ${tone}` }, note))
    const response = this.#compare(summary.avgResponseSeconds, previousSummary.avgResponseSeconds, 'da abertura até alguém assumir')
    const resolution = this.#compare(summary.avgResolutionSeconds, previousSummary.avgResolutionSeconds, 'da abertura ao encerramento')
    const rate = summary.closed ? ` (${Math.round((summary.reopened / summary.closed) * 100)}%)` : ''

    return el('div', { class: 'stack' },
      data.sector && el('p', { class: 'muted' }, `Chamados abertos por ${data.sector.name}.`),
      el('div', { class: 'stats' },
        stat('Tempo médio de resposta', formatSeconds(summary.avgResponseSeconds), response.text, response.tone),
        stat('Tempo médio de resolução', formatSeconds(summary.avgResolutionSeconds), resolution.text, resolution.tone),
        stat('Encerrados', formatNumber(summary.closed), `${plural(summary.reopened, 'reaberto', 'reabertos')}${rate}`),
        stat('Abertos no período', formatNumber(summary.total), `${summary.taken} assumidos · ${now.unassigned} sem responsável agora`)),
      section(data.perDay.length > 31 ? 'Abertos e encerrados por semana' : 'Abertos e encerrados por dia', columnChart(this.#series(data.perDay))),
      el('div', { class: 'columns' },
        section('Por categoria', data.byCategory.length ? table({
          caption: 'Por categoria',
          rows: data.byCategory,
          columns: [
            { label: 'Categoria', main: true, render: (row) => row.label },
            { label: 'Chamados', numeric: true, render: (row) => formatNumber(row.count) },
            { label: 'Resolução média', numeric: true, render: (row) => formatSeconds(row.avgResolutionSeconds) },
          ],
        }) : el('p', { class: 'small muted' }, 'Sem chamados no período.')),
        section('Por atendente', data.byAssignee.length ? table({
          caption: 'Por atendente',
          rows: data.byAssignee,
          columns: [
            { label: 'Pessoa', main: true, render: (row) => row.name },
            { label: 'Em andamento', numeric: true, render: (row) => row.inProgress },
            { label: 'Encerrados', numeric: true, render: (row) => row.closed },
            { label: 'Resposta média', numeric: true, render: (row) => formatSeconds(row.avgResponseSeconds) },
          ],
        }) : el('p', { class: 'small muted' }, 'Ninguém atendeu no período.'))),
      data.oldestUnassigned.length ? section('Esperando há mais tempo', el('ul', { class: 'rows', role: 'list' }, ...data.oldestUnassigned.map((ticket) => el('li', {}, el('a', { class: 'row-link', href: `/chamados/${ticket.id}` },
        el('span', { class: 'muted small' }, `#${ticket.number}`), el('span', { class: 'row-link__title' }, ticket.title),
        el('span', { class: 'small muted' }, `${ticket.requesterName} · ${ticket.requesterDepartment}`), el('span', { class: 'small stat__danger' }, `aberto ${formatAgo(ticket.createdAt)}`)))))) : stateBox('Nenhum chamado esperando na fila.'),
      el('p', { class: 'small muted' }, `Período de ${formatDate(`${data.period.from}T12:00:00`)} a ${formatDate(`${data.period.to}T12:00:00`)}, comparado com o período anterior de mesmo tamanho.`))
  }

  async #export() {
    toaster.info('Gerando a planilha…')
    try {
      const file = await this.api.tickets.export()
      saveFile(file.blob, file.fileName || 'chamados.xlsx')
      toaster.success('Planilha baixada.')
    } catch (error) {
      toaster.error(errorMessage(error))
    }
  }
}
