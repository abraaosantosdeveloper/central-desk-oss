// @ts-check
// Poucas opções lado a lado no computador; no celular viram um seletor só.
import { compact, el, onBreakpoint, replace } from '../core/dom.js'

export class Segmented {
  element = el('div', { class: 'segmented-slot' })
  #options
  #value
  #label
  #onChange

  constructor({ label, options, value, onChange, signal }) {
    this.#label = label
    this.#options = options
    this.#value = value
    this.#onChange = onChange
    onBreakpoint(compact, () => this.#render(), signal)
    this.#render()
  }

  update(options, value = this.#value) {
    this.#options = options
    this.#value = value
    this.#render()
  }

  #pick(value) {
    this.#value = value
    this.#render()
    this.#onChange(value)
  }

  #render() {
    if (compact.matches) {
      const select = el('select', { class: 'control', 'aria-label': this.#label, onchange: () => this.#pick(select.value) },
        ...this.#options.map((item) => el('option', { value: item.value }, item.label)))
      select.value = this.#value
      replace(this.element, select)
      return
    }
    replace(this.element, el('div', { class: 'segmented', role: 'group', 'aria-label': this.#label },
      ...this.#options.map((item) => el('button', { type: 'button', 'aria-pressed': String(item.value === this.#value), onclick: () => this.#pick(item.value) }, item.label))))
  }
}
