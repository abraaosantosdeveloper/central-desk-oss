// @ts-check
/** Rascunho do novo chamado, por pessoa, neste navegador. Sem armazenamento, só não salva. */
export class TicketDraft {
  #key

  constructor(userId) {
    this.#key = `centraldesk:rascunho-chamado:${userId}`
  }

  read() {
    try {
      return JSON.parse(localStorage.getItem(this.#key) ?? '{}') ?? {}
    } catch {
      return {}
    }
  }

  /** @returns {boolean} true se há algo salvo */
  write(data) {
    try {
      if (!data.title && !data.description) {
        localStorage.removeItem(this.#key)
        return false
      }
      localStorage.setItem(this.#key, JSON.stringify(data))
      return true
    } catch {
      return false
    }
  }

  clear() {
    try {
      localStorage.removeItem(this.#key)
    } catch {
      // Armazenamento bloqueado: não há o que apagar
    }
  }
}
