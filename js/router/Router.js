// @ts-check
// Navegação sem recarregar a página. A tela vai depois do # (/#/fila), então atualizar a página
// funciona em qualquer servidor de arquivos, sem configuração.

const UUID = '[0-9a-fA-F-]{36}'

export class Router {
  #routes
  #onChange

  /**
   * @param {any[]} routes
   * @param {(route: any, params: Record<string, string>, url: URL) => void} onChange
   */
  constructor(routes, onChange) {
    this.#routes = routes.map((route) => ({ ...route, pattern: new RegExp(`^${route.path.replace(':id', `(?<id>${UUID})`)}/?$`) }))
    this.#onChange = onChange
  }

  start() {
    window.addEventListener('popstate', () => this.resolve())
    document.addEventListener('click', (event) => this.#click(event))
    this.#adoptPath()
    this.resolve()
  }

  go(to) {
    history.pushState({ internal: true }, '', `#${to}`)
    this.resolve()
  }

  replace(to) {
    history.replaceState(history.state, '', `#${to}`)
    this.resolve()
  }

  /** Volta na navegação; se a pessoa chegou direto neste endereço, vai para o início. */
  back() {
    if (history.state?.internal) history.back()
    else this.go('/')
  }

  resolve() {
    const url = new URL(location.hash.slice(1) || '/', location.origin)
    for (const route of this.#routes) {
      const match = route.pattern.exec(url.pathname)
      if (match) return this.#onChange(route, { ...match.groups }, url)
    }
    this.replace('/')
  }

  /** Um endereço sem # (o link de um e-mail, por exemplo) vira o endereço da tela correspondente. */
  #adoptPath() {
    if (location.hash.startsWith('#/')) return
    const path = location.pathname === '/index.html' ? '/' : location.pathname
    history.replaceState(history.state, '', `/#${path}${location.search}`)
  }

  /** Links do próprio site navegam aqui dentro; o resto segue o comportamento do navegador. */
  #click(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const anchor = event.target.closest?.('a[href^="#/"]')
    if (!anchor || anchor.target) return
    event.preventDefault()
    this.go(anchor.getAttribute('href').slice(1))
  }
}
