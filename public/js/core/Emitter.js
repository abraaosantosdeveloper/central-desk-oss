// @ts-check
/** Avisa quem se inscreveu quando algo muda. */
export class Emitter {
  #listeners = new Set()

  /** @returns {() => void} função que cancela a inscrição */
  subscribe(listener, signal) {
    this.#listeners.add(listener)
    const off = () => this.#listeners.delete(listener)
    signal?.addEventListener('abort', off, { once: true })
    return off
  }

  emit(value) {
    for (const listener of [...this.#listeners]) listener(value)
  }
}
