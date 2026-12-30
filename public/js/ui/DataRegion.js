// @ts-check
// Um pedaço da tela que vem do servidor: esqueleto, conteúdo suave, erro com "Tentar de novo"
// e atualização silenciosa (só redesenha se algo mudou, para não tirar o foco de ninguém).
import { ApiError, errorMessage } from '../api/ApiError.js'
import { el, replace } from '../core/dom.js'
import { button, skeleton, stateBox } from './widgets.js'

export class DataRegion {
  element = el('div', { class: 'region' })
  data = null
  #load
  #render
  #shape
  #signal
  #snapshot = ''
  #sequence = 0

  constructor({ load, render, shape = 'list', count = 5, signal }) {
    this.#load = load
    this.#render = render
    this.#shape = [shape, count]
    this.#signal = signal
  }

  async reload({ silent = false } = {}) {
    const sequence = ++this.#sequence
    if (!silent && this.data === null) replace(this.element, skeleton(.../** @type {[string, number]} */ (this.#shape)))
    else if (!silent) this.#loading(true)
    try {
      const data = await this.#load()
      if (sequence !== this.#sequence || this.#signal.aborted) return
      if (silent && JSON.stringify(data) === this.#snapshot) return
      this.set(data, !silent)
    } catch (error) {
      if (sequence !== this.#sequence || this.#signal.aborted || (silent && this.data !== null)) return
      if (!(error instanceof ApiError)) console.error(error)
      this.data = null
      this.#snapshot = ''
      const message = error instanceof ApiError && error.status === 404 ? 'Não encontrado, ou você não tem acesso.' : errorMessage(error)
      replace(this.element, stateBox(message, button('Tentar de novo', () => this.reload(), '', 'refresh'), 'alert'))
    } finally {
      if (sequence === this.#sequence) this.#loading(false)
    }
  }

  /** Já há conteúdo na tela: ele esmaece e um giro aparece por cima. */
  #loading(on) {
    this.element.classList.toggle('is-loading', on)
    this.element.setAttribute('aria-busy', String(on))
  }

  /** Mostra dados que a tela já tem (por exemplo, a resposta de uma ação). */
  set(data, animate = false) {
    this.data = data
    this.#snapshot = JSON.stringify(data)
    replace(this.element, this.#render(data))
    if (animate) this.element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
  }
}
