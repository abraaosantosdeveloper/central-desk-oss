// @ts-check
// Aviso fixo quando a API não responde; tenta de novo sozinho.
import { el } from '../core/dom.js'

const RETRY_MS = 10_000

export class ServerBanner {
  element = el('div', { class: 'server-banner', role: 'status', hidden: true })
  #timer
  #probe

  /** @param {() => Promise<any>} probe @param {import('../core/Emitter.js').Emitter} availability */
  constructor(probe, availability) {
    this.#probe = probe
    this.element.append(
      el('span', {}, 'Não foi possível falar com o servidor. Ele pode estar iniciando; tentando de novo.'),
      el('button', { type: 'button', class: 'btn', onclick: () => this.#retry() }, 'Tentar agora'))
    availability.subscribe((down) => this.#set(down))
  }

  #set(down) {
    this.element.hidden = !down
    clearTimeout(this.#timer)
    if (down && !document.hidden) this.#timer = setTimeout(() => this.#retry(), RETRY_MS)
  }

  async #retry() {
    clearTimeout(this.#timer)
    try {
      await this.#probe()
    } catch {
      // Continua fora do ar: o aviso fica e uma nova tentativa é agendada
      this.#timer = setTimeout(() => this.#retry(), RETRY_MS)
    }
  }
}
