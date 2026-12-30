// @ts-check
// Monta os serviços, protege as rotas e troca as telas.
import { Api } from './api/Api.js'
import { errorMessage } from './api/ApiError.js'
import { HttpClient } from './api/HttpClient.js'
import { el, replace } from './core/dom.js'
import { Router } from './router/Router.js'
import { routes } from './router/routes.js'
import { Activity } from './services/Activity.js'
import { Catalog } from './services/Catalog.js'
import { Poller } from './services/Poller.js'
import { Session } from './services/Session.js'
import { modal } from './ui/Modal.js'
import { ProgressBar } from './ui/ProgressBar.js'
import { ServerBanner } from './ui/ServerBanner.js'
import { Shell } from './ui/Shell.js'
import { button, skeleton, stateBox } from './ui/widgets.js'

/**
 * @typedef {object} Context
 * @property {{ apiUrl: string, supportTeamName: string, emailPlaceholder: string }} config
 * @property {Api} api
 * @property {Session} session
 * @property {Activity} activity
 * @property {Poller} poller
 * @property {Catalog} catalog
 * @property {Router} router
 * @property {() => void} forgetResponses  usado pelo "Atualizar agora"
 */

export class App {
  /** @type {Context} */
  #context
  #banner
  #shell
  #view = null
  #slot = el('div')
  #signedIn = false

  constructor(root, config) {
    const http = new HttpClient(config.apiUrl)
    const api = new Api(http)
    const session = new Session(api, config)
    const activity = new Activity(api, session)
    const poller = new Poller()
    const router = new Router(routes, (route, params, url) => this.#show(route, params, url))
    this.#context = { config, api, session, activity, poller, catalog: new Catalog(api), router, forgetResponses: () => http.forget() }
    this.#shell = new Shell(this.#context)
    this.#banner = new ServerBanner(() => { http.forget(); return api.catalog.departments() }, http.availability)

    // A cada consulta: confere a sessão (papéis podem mudar) e atualiza contadores e notificações
    poller.add(async () => {
      if (!session.authenticated) return
      await session.load()
      await activity.sync()
    })
    // Visitante que nunca entrou também recebe 401: para ele não há sessão expirada
    http.onSessionExpired = () => session.authenticated && session.end('expired')
    http.onAccountInactive = () => session.authenticated && session.end('deactivated')
    session.changes.subscribe(() => !session.authenticated && this.#signedOut())
    root.replaceChildren(new ProgressBar(http.saving).element, this.#banner.element, this.#slot)
  }

  async start() {
    replace(this.#slot, loading())
    try {
      await this.#context.session.load()
    } catch (error) {
      replace(this.#slot, el('div', { class: 'boot' }, stateBox(errorMessage(error), button('Tentar de novo', () => this.start()), 'alert')))
      return
    }
    this.#context.router.start()
  }

  /** @returns {string} para onde desviar, ou vazio se pode mostrar a rota */
  #guard(route, url) {
    const { session } = this.#context
    if (route.guest) return session.authenticated ? (session.mustChangePassword ? '/criar-senha' : '/') : ''
    if (!session.authenticated) {
      const target = `${url.pathname}${url.search}`
      return target === '/' ? '/login' : `/login?redirect=${encodeURIComponent(target)}`
    }
    if (session.mustChangePassword) return route.open ? '' : '/criar-senha'
    if (route.open) return '/'
    if (route.can && !session[route.can]) return session.canHandle ? '/chamados' : '/'
    return ''
  }

  #show(route, params, url) {
    const { router } = this.#context
    const redirect = this.#guard(route, url)
    if (redirect) return router.replace(redirect)

    this.#view?.destroy()
    modal.finish()
    this.#startSession()
    this.#view = new route.view(this.#context, params, url.searchParams)
    document.title = `${route.title} · CentralDesk`

    const content = this.#view.render()
    if (route.guest || route.open) {
      replace(this.#slot, content)
    } else {
      this.#shell.setPath(url.pathname)
      replace(this.#shell.outlet, content)
      if (!this.#shell.element.isConnected) replace(this.#slot, this.#shell.element)
    }
    window.scrollTo(0, 0)
    this.#shell.outlet.scrollTop = 0
    this.#slot.querySelector('h1')?.focus({ preventScroll: true })
  }

  /** Na primeira tela depois de entrar, liga a consulta periódica. */
  #startSession() {
    const { session, activity, poller } = this.#context
    if (this.#signedIn || !session.authenticated || session.mustChangePassword) return
    this.#signedIn = true
    // Primeiro o que está na tela; contadores e avisos vêm logo depois
    setTimeout(() => activity.sync(), 1500)
    poller.start()
  }

  #signedOut() {
    const { poller, activity, catalog, router } = this.#context
    this.#signedIn = false
    poller.stop()
    activity.reset()
    catalog.clear()
    modal.finish()
    router.replace('/login')
  }
}

export const loading = () => el('div', { class: 'boot' }, skeleton('list', 4))
