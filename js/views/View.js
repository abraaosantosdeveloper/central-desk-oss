// @ts-check
// Base de toda tela. O sinal é abortado na saída: ouvintes, temporizadores e consultas param junto.
import { el, icon, iconButton, onPress } from '../core/dom.js'
import { formatClock } from '../core/format.js'
import { DataRegion } from '../ui/DataRegion.js'

export class View {
  #abort = new AbortController()

  /**
   * @param {import('../app.js').Context} context
   * @param {Record<string, string>} params
   * @param {URLSearchParams} query
   */
  constructor(context, params, query) {
    this.context = context
    this.params = params
    this.query = query
  }

  get signal() { return this.#abort.signal }
  get api() { return this.context.api }
  get session() { return this.context.session }

  /** @returns {Node} */
  render() {
    throw new Error('A tela precisa implementar render()')
  }

  destroy() {
    this.#abort.abort()
  }

  region(options) {
    return new DataRegion({ ...options, signal: this.signal })
  }

  /** Carrega as regiões agora e de novo a cada consulta periódica. */
  live(...regions) {
    for (const region of regions) region.reload()
    this.context.poller.add(() => Promise.all(regions.map((region) => region.reload({ silent: true }))), this.signal)
  }

  /** "Atualizado às 14:32", com o botão de atualizar na hora. */
  refreshStamp() {
    const text = el('span', {}, `Atualizado às ${formatClock(Date.now())}`)
    this.context.poller.add(async () => { text.textContent = `Atualizado às ${formatClock(Date.now())}` }, this.signal)
    return el('span', { class: 'stamp small muted', role: 'status' }, text, iconButton('refresh', 'Atualizar agora', onPress(() => {
      this.context.forgetResponses()
      return this.context.poller.runNow()
    })))
  }

  /** Cabeçalho padrão: caminho, título, subtítulo e ações. */
  header({ title, subtitle = '', crumbs = [], actions = null, live = false, back = false }) {
    const trail = crumbs.length > 0 && el('nav', { class: 'crumbs small muted', 'aria-label': 'Caminho' },
      ...crumbs.flatMap((crumb, index) => [index > 0 && el('span', { 'aria-hidden': 'true' }, '/'), crumb.href ? el('a', { href: crumb.href }, crumb.label) : el('span', {}, crumb.label)]))
    return el('header', { class: 'pagehead' },
      back && el('button', { type: 'button', class: 'btn btn--ghost pagehead__back', onclick: () => this.context.router.back() }, icon('chevronLeft', 16), 'Voltar'),
      trail,
      el('div', { class: 'head' },
        el('div', { class: 'head__text' }, el('h1', { tabindex: '-1' }, title), subtitle && el('p', { class: 'muted' }, subtitle), live && this.refreshStamp()),
        actions))
  }

  page(...content) {
    return el('div', { class: 'page' }, ...content)
  }
}
