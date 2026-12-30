// @ts-check
// Área logada: barra lateral no computador; no celular, gaveta que sobe do rodapé, em largura total.
import { append, el, icon, iconButton, medium, replace } from '../core/dom.js'
import { actionMenu, confirmScreen } from './actions.js'
import { brand } from './brand.js'
import { openHelp } from './help.js'
import { modal } from './Modal.js'
import { avatar } from './widgets.js'

export class Shell {
  outlet = el('main', { class: 'shell__main', id: 'conteudo', tabindex: '-1' })
  element
  #context
  #side = el('nav', { class: 'nav', 'aria-label': 'Navegação principal' })
  #sheetNav = el('nav', { class: 'nav', 'aria-label': 'Navegação principal' })
  #sheet
  #bell = el('a', { class: 'btn btn--icon bell', href: '/notificacoes' })
  #path = '/'

  /** @param {import('../app.js').Context} context */
  constructor(context) {
    this.#context = context
    const close = () => this.#sheet.close()
    this.#sheet = el('dialog', { class: 'menu menu--sheet', 'aria-label': 'Menu', onclick: (event) => (event.target === this.#sheet || event.target.closest('a')) && close() },
      el('div', { class: 'menu__head' }, brand(), el('span', { class: 'shell__spacer' }), iconButton('close', 'Fechar menu', close)),
      this.#sheetNav)
    medium.addEventListener('change', close)

    this.element = el('div', { class: 'shell' },
      el('a', { class: 'skip', href: '#conteudo', onclick: (event) => {
        event.preventDefault()
        this.outlet.focus()
      } }, 'Pular para o conteúdo'),
      el('aside', { class: 'shell__sidebar' }, brand(), this.#side),
      el('div', { class: 'shell__column' },
        el('header', { class: 'shell__header' }, brand(), el('span', { class: 'shell__spacer' }), this.#bell, iconButton('help', 'Ajuda', () => openHelp(context.session))),
        this.outlet,
        el('button', { type: 'button', class: 'btn shell__bottom', 'aria-haspopup': 'dialog', onclick: () => this.#sheet.showModal() }, icon('menu'), 'Menu')),
      this.#sheet)
    context.activity.changes.subscribe(() => this.render())
  }

  setPath(path) {
    this.#path = path
    this.#sheet.close()
    this.render()
  }

  render() {
    const { session, activity } = this.#context
    if (!session.authenticated) return
    replace(this.#bell, icon('bell', 20), activity.unread > 0 && el('span', { class: 'bell__dot' }))
    this.#bell.setAttribute('aria-label', `Notificações, ${activity.unread} não lidas`)
    for (const nav of [this.#side, this.#sheetNav]) this.#fill(nav)
  }

  /** @returns {any[]} */
  #sections() {
    const { session, activity } = this.#context
    return [
      { items: [['/', 'Início', 'home'], ['/notificacoes', 'Notificações', 'bell', activity.unread], ['/chamados/novo', 'Novo chamado', 'plus'], ['/chamados', 'Meus chamados', 'doc']] },
      session.canHandle && { title: 'Atendimento', items: [['/fila', 'Fila de atendimento', 'inbox', activity.queueOpen], ['/atendimentos', 'Meus atendimentos', 'board']] },
      session.canOverview && { title: 'Acompanhamento', items: [['/todos-os-chamados', session.isAdmin ? 'Todos os chamados' : 'Chamados do setor', 'layers'], ['/painel-ao-vivo', 'Painel ao vivo', 'pulse'], ['/metricas', 'Métricas', 'chart']] },
      session.isAdmin && { title: 'Administração', items: [['/usuarios', 'Usuários', 'users'], ['/aprovacoes', 'Aprovações', 'approve', activity.pendingApprovals], ['/categorias', 'Categorias', 'tag']] },
    ].filter(Boolean)
  }

  #fill(nav) {
    const { session } = this.#context
    const item = (href, label, leading, count = 0) => el('a', { class: href === this.#path ? 'nav__item is-active' : 'nav__item', href, 'aria-current': href === this.#path ? 'page' : undefined },
      leading, el('span', { class: 'nav__label' }, label), count > 0 && el('span', { class: 'nav__count' }, count))
    replace(nav,
      item(`${session.canOverview ? '/todos-os-chamados' : '/chamados'}?busca=1`, 'Buscar chamados', icon('search')),
      ...this.#sections().flatMap((group) => [group.title && el('p', { class: 'nav__section' }, group.title), ...group.items.map(([href, label, name, count]) => item(href, label, icon(name), count))]))
    append(nav,
      el('p', { class: 'nav__section' }, 'Conta'),
      el('div', { class: 'nav__account' },
        this.#profileLink(),
        actionMenu([
          { label: 'Meu perfil', icon: 'user', run: () => this.#context.router.go('/perfil') },
          { label: 'Ajuda', icon: 'help', run: () => openHelp(session) },
          { label: 'Sair', icon: 'logout', run: () => this.#logout() },
        ], 'Opções da conta')))
    // A gaveta fecha antes de abrir a janela: nunca uma sobre a outra
    nav.querySelector('.nav__account button').addEventListener('click', () => this.#sheet.close(), { capture: true })
  }

  #profileLink() {
    const { session } = this.#context
    const current = this.#path === '/perfil'
    return el('a', { class: current ? 'nav__item is-active' : 'nav__item', href: '/perfil', 'aria-current': current ? 'page' : undefined },
      avatar(session.user.fullName, 28),
      el('span', { class: 'nav__label' }, session.user.fullName, el('span', { class: 'option__hint' }, session.roleLabel)))
  }

  #logout() {
    modal.open(confirmScreen({
      title: 'Sair do CentralDesk?',
      description: 'Você vai precisar entrar de novo para ver seus chamados.',
      label: 'Sair',
      onConfirm: () => this.#context.session.logout(),
    }))
  }
}
