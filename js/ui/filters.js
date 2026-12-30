// @ts-check
// Filtros como ícones soltos, sem fundo e sem borda. Tudo abre na janela única do sistema:
// o funil lista os filtros e a escolha desliza dentro dela. Um filtro com `icon` ganha botão próprio.
import { compact, el, iconButton, onBreakpoint, onPress, replace } from '../core/dom.js'
import { modal } from './Modal.js'
import { option } from './widgets.js'

/**
 * @typedef {object} Filter
 * @property {string} id
 * @property {string} label
 * @property {{ value: string, label: string }[]} options
 * @property {string} [all]         rótulo do valor vazio; sem ele, o filtro sempre tem um valor
 * @property {string} [icon]        ícone do botão próprio (ordem, período)
 * @property {boolean} [showValue]  mostra o valor atual ao lado dos ícones, mesmo sem mudança
 * @property {boolean} [mobileOnly] no computador a tela já mostra isso de outro jeito
 */

export class FilterBar {
  element = el('div', { class: 'filters' })
  /** @type {Filter[]} */
  #filters = []
  values
  #defaults
  #onChange
  #prepare
  // Os botões são criados uma vez: ao fechar a janela, o foco volta para o mesmo elemento
  #buttons = new Map()

  /** @param {{ filters: Filter[], values: Record<string, string>, onChange: (values: any) => void, signal: AbortSignal, prepare?: () => Promise<any> }} options  `prepare` busca as opções antes de abrir */
  constructor({ filters, values, onChange, signal, prepare = undefined }) {
    this.#prepare = prepare
    this.#filters = filters
    this.#defaults = { ...values }
    this.values = { ...values }
    this.#onChange = onChange
    onBreakpoint(compact, () => this.#render(), signal)
    this.#render()
  }

  /** Atualiza as opções (listas que chegam depois) ou um valor mudado fora daqui. */
  update(filters, values = {}) {
    this.#filters = filters
    Object.assign(this.values, values)
    this.#render()
  }

  get changed() {
    return this.#filters.filter((filter) => this.#isSet(filter)).length
  }

  #isSet(filter) {
    return (this.values[filter.id] ?? '') !== (this.#defaults[filter.id] ?? '')
  }

  #visible() {
    return this.#filters.filter((filter) => compact.matches || !filter.mobileOnly)
  }

  #apply(next) {
    this.values = next
    this.#render()
    this.#onChange(this.values)
  }

  #choices(filter) {
    return filter.all === undefined ? filter.options : [{ value: '', label: filter.all }, ...filter.options]
  }

  #current(filter) {
    return this.#choices(filter).find((item) => item.value === (this.values[filter.id] ?? ''))?.label ?? ''
  }

  #listScreen() {
    const list = el('div', { class: 'options' })
    const draw = () => replace(list, ...this.#visible().filter((filter) => !filter.icon).map((filter) =>
      option({ label: filter.label, hint: this.#current(filter), chevron: true, onclick: () => modal.push(this.#choiceScreen(filter, () => { draw(); modal.back() })) })))
    draw()
    return { title: 'Filtros', content: el('div', { class: 'form' }, list, el('button', { type: 'button', class: 'btn btn--primary', onclick: () => modal.finish() }, 'Ver resultados')) }
  }

  /** @param {Filter} filter @param {() => void} done o que fazer depois da escolha */
  #choiceScreen(filter, done) {
    return {
      title: filter.label,
      content: el('div', { class: 'options' }, ...this.#choices(filter).map(({ value, label }) =>
        option({ label, check: (this.values[filter.id] ?? '') === value, onclick: () => { this.#apply({ ...this.values, [filter.id]: value }); done() } }))),
    }
  }

  /** O funil: com um filtro só, vai direto para as opções dele. */
  async #openGroup() {
    await this.#prepare?.()
    const grouped = this.#visible().filter((filter) => !filter.icon)
    modal.open(grouped.length === 1 ? this.#choiceScreen(grouped[0], () => modal.finish()) : this.#listScreen())
  }

  #button(id, iconName, label, onclick) {
    if (!this.#buttons.has(id)) {
      const button = iconButton(iconName, label, onPress(onclick))
      button.classList.add('filters__button')
      button.setAttribute('aria-haspopup', 'dialog')
      this.#buttons.set(id, button)
    }
    return this.#buttons.get(id)
  }

  /** Cor de destaque, quantidade e dica: dá para ver o que está filtrado sem abrir. */
  #mark(button, label, active, count = 0) {
    button.classList.toggle('is-set', active)
    button.setAttribute('aria-label', count ? `${label} (${count})` : label)
    button.title = label
    button.querySelector('.filters__count')?.remove()
    if (count) button.append(el('span', { class: 'filters__count', 'aria-hidden': 'true' }, String(count)))
    return button
  }

  #render() {
    const visible = this.#visible()
    const grouped = visible.filter((filter) => !filter.icon)
    const set = grouped.filter((filter) => this.#isSet(filter))
    const controls = []
    if (grouped.length) controls.push(this.#mark(this.#button('group', 'filter', 'Filtros', () => this.#openGroup()), 'Filtros', set.length > 0, set.length))
    for (const filter of visible.filter((item) => item.icon)) {
      const button = this.#button(filter.id, filter.icon, filter.label, () => {
        // Busca a definição atual: as opções podem ter mudado desde a criação do botão
        const latest = this.#filters.find((item) => item.id === filter.id)
        modal.open(this.#choiceScreen(latest, () => modal.finish()))
      })
      controls.push(this.#mark(button, `${filter.label}: ${this.#current(filter)}`, this.#isSet(filter)))
    }
    const summary = visible.filter((filter) => filter.showValue || this.#isSet(filter)).map((filter) => this.#current(filter)).join(' · ')
    if (summary) controls.push(el('span', { class: 'filters__summary small muted', role: 'status' }, summary))
    if (visible.some((filter) => this.#isSet(filter))) controls.push(el('button', { type: 'button', class: 'btn btn--ghost', onclick: () => this.#apply({ ...this.#defaults }) }, 'Limpar filtros'))
    replace(this.element, ...controls)
  }
}
