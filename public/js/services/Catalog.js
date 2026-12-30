// @ts-check
import { byName } from '../core/format.js'

/** Listas que quase não mudam: busca uma vez e reaproveita. */
export class Catalog {
  #api
  #cache = new Map()

  /** @param {import('../api/Api.js').Api} api */
  constructor(api) {
    this.#api = api
  }

  departments() { return this.#once('departments', async () => (await this.#api.catalog.departments()).sort(byName)) }
  categories() { return this.#once('categories', () => this.#api.catalog.categories()) }
  priorities() { return this.#once('priorities', async () => (await this.#api.catalog.priorities()).sort((a, b) => a.id - b.id)) }

  forget(name) {
    this.#cache.delete(name)
  }

  clear() {
    this.#cache.clear()
  }

  #once(name, load) {
    if (!this.#cache.has(name)) {
      this.#cache.set(name, load().catch((error) => {
        this.#cache.delete(name)
        throw error
      }))
    }
    return this.#cache.get(name)
  }
}
