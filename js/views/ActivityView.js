// @ts-check
import { el, icon, replace } from '../core/dom.js'
import { formatAgo, plural } from '../core/format.js'
import { ActionBar } from '../ui/actions.js'
import { FilterBar } from '../ui/filters.js'
import { avatar, button, callout, stateBox } from '../ui/widgets.js'
import { View } from './View.js'

export class ActivityView extends View {
  #category = ''
  #onlyUnread = false

  render() {
    const { activity } = this.context
    const summary = el('p', { class: 'muted', role: 'status' })
    const list = el('div', { class: 'stack' })
    const actions = new ActionBar(this.signal)
    const draw = () => {
      summary.textContent = activity.unread ? plural(activity.unread, 'não lida', 'não lidas') : 'Tudo lido'
      actions.set([{ label: 'Marcar todas como lidas', icon: 'checkDouble', primary: true, disabled: !activity.unread, run: () => activity.markAllRead(this.#category) }])
      const visible = activity.items.filter((item) => (!this.#category || item.category === this.#category) && (!this.#onlyUnread || !item.read))
      if (!visible.length) {
        replace(list, stateBox(this.#onlyUnread || this.#category ? 'Nada com esses filtros.' : 'Nenhuma notificação por enquanto.'))
        return
      }
      replace(list, el('ol', { class: 'feed', role: 'list' }, ...visible.map((item) => el('li', { class: item.read ? '' : 'is-unread' },
        item.actor ? avatar(item.actor, 32) : el('span', { class: 'feed__icon' }, icon('bell', 16)),
        el('div', {},
          el('p', {}, item.actor && el('strong', {}, `${item.actor} `), item.text),
          el('span', { class: 'small muted' }, `${formatAgo(item.at)} · ${item.category === 'TICKETS' ? 'Chamados' : 'Administração'}`),
          el('div', { class: 'row' }, el('a', { class: 'btn', href: item.href, onclick: () => activity.markRead(item.id) }, item.linkLabel),
            !item.read && button('Marcar como lida', () => activity.markRead(item.id), 'btn--ghost')))))))
    }
    const filters = new FilterBar({
      values: { category: '', read: '' },
      signal: this.signal,
      filters: [
        { id: 'category', label: 'Categoria', all: 'Todas', options: [{ value: 'TICKETS', label: 'Chamados' }, ...(this.session.isAdmin ? [{ value: 'ADMINISTRATION', label: 'Administração' }] : [])] },
        { id: 'read', label: 'Leitura', all: 'Todas', options: [{ value: 'unread', label: 'Só não lidas' }] },
      ],
      onChange: ({ category, read }) => { this.#category = category; this.#onlyUnread = read === 'unread'; draw() },
    })
    activity.changes.subscribe(draw, this.signal)
    draw()

    const head = this.header({ title: 'Notificações', crumbs: [{ label: 'Notificações' }], actions: actions.element, live: true })
    head.querySelector('.head__text').append(summary)
    return this.page(head,
      callout('info', 'info', 'Aqui aparece o que aconteceu desde que você abriu o CentralDesk nesta aba: chamados novos, mudanças nos seus chamados e pedidos de entrada. A consulta é feita a cada minuto.'),
      el('div', { class: 'toolbar' }, filters.element),
      list)
  }
}
