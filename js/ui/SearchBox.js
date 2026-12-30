// @ts-check
// Computador: campo na barra. Celular: só a lupa, que abre a busca por cima de tudo,
// com o fundo escurecido e borrado. A tecla "/" leva à busca.
import { compact, el, icon, iconButton, onBreakpoint, replace } from '../core/dom.js'

export class SearchBox {
  element = el('div', { class: 'search-slot' })
  #input
  #trigger
  #overlay
  #form
  #desktop = el('div', { class: 'search' }, el('span', { class: 'search__icon' }, icon('search', 16)))
  #clear
  #timer

  constructor({ label, placeholder = '', onSearch, signal }) {
    this.#input = el('input', { type: 'search', class: 'control', 'aria-label': label, placeholder, enterkeyhint: 'search', maxlength: 120 })
    this.#trigger = iconButton('search', label, () => this.focus())
    this.#trigger.classList.add('search__trigger')
    this.#clear = el('button', { type: 'button', class: 'btn btn--ghost', onclick: () => { this.#input.value = ''; this.#changed(onSearch, 0); this.#input.focus() } }, 'Limpar')
    this.#form = el('form', { class: 'search-overlay__panel', role: 'search', onsubmit: (event) => { event.preventDefault(); this.#changed(onSearch, 0); this.#overlay.close() } })
    this.#overlay = el('dialog', { class: 'search-overlay', 'aria-label': label, onclick: (event) => event.target === this.#overlay && this.#overlay.close() }, this.#form)
    document.body.append(this.#overlay)
    this.#input.addEventListener('input', () => this.#changed(onSearch, 350))
    window.addEventListener('keydown', (event) => this.#shortcut(event), { signal })
    onBreakpoint(compact, () => this.#place(), signal)
    signal.addEventListener('abort', () => { clearTimeout(this.#timer); this.#overlay.remove() }, { once: true })
    this.#place()
    this.#mark()
  }

  focus() {
    if (compact.matches && !this.#overlay.open) this.#overlay.showModal()
    this.#input.focus()
  }

  #changed(onSearch, delay) {
    this.#mark()
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => onSearch(this.#input.value.trim()), delay)
  }

  #mark() {
    this.#clear.hidden = !this.#input.value
    this.#trigger.classList.toggle('is-set', !!this.#input.value)
  }

  /** O mesmo campo muda de lugar conforme a largura, então o texto não se perde. */
  #place() {
    this.#overlay.close()
    this.#input.classList.toggle('search__input', !compact.matches)
    if (compact.matches) {
      replace(this.#form, this.#input, iconButton('close', 'Fechar busca', () => this.#overlay.close()),
        el('div', { class: 'search-overlay__foot' }, el('span', { class: 'small muted' }, ''), this.#clear, el('button', { type: 'submit', class: 'btn btn--primary' }, 'Ver resultados')))
      replace(this.element, this.#trigger)
    } else {
      this.#desktop.append(this.#input)
      replace(this.element, this.#desktop)
    }
  }

  #shortcut(event) {
    if (event.key !== '/' || event.target.closest?.('input, textarea, select, dialog')) return
    event.preventDefault()
    this.focus()
  }
}
