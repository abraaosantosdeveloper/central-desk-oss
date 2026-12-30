// @ts-check
// Substitui o tempo real: consulta de tempos em tempos, só com a página aberta e à vista.

// Voltar para a janela só consulta de novo se a última consulta já tem esta idade
const RETURN_MS = 30_000

export class Poller {
  #tasks = new Set()
  #timer
  #running = false
  #lastRun = 0
  #interval

  constructor(intervalMs = 60_000) {
    this.#interval = intervalMs
    document.addEventListener('visibilitychange', () => this.#visibilityChanged())
  }

  /** Registra uma tarefa; ela sai quando o sinal é abortado. */
  add(task, signal) {
    this.#tasks.add(task)
    signal?.addEventListener('abort', () => this.#tasks.delete(task), { once: true })
  }

  start() {
    this.#running = true
    this.#lastRun = Date.now()
    this.#schedule(this.#interval)
  }

  stop() {
    this.#running = false
    clearTimeout(this.#timer)
  }

  /** Roda todas as tarefas agora e recomeça a contagem. */
  async runNow() {
    clearTimeout(this.#timer)
    this.#lastRun = Date.now()
    await Promise.allSettled([...this.#tasks].map((task) => task()))
    if (this.#running && !document.hidden) this.#schedule(this.#interval)
  }

  #schedule(delay) {
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => this.runNow(), delay)
  }

  /** Aba escondida: para. Voltou: consulta já só se passaram 30 s; senão, espera completar. */
  #visibilityChanged() {
    if (!this.#running) return
    if (document.hidden) return clearTimeout(this.#timer)
    const elapsed = Date.now() - this.#lastRun
    this.#schedule(elapsed >= RETURN_MS ? 0 : RETURN_MS - elapsed)
  }
}
