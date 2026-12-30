// @ts-check
// Mensagens entre solicitante e responsável. O campo de escrever fica fora da área que se atualiza,
// então o texto e o foco não se perdem a cada consulta.
import { errorMessage } from '../../api/ApiError.js'
import { el, icon, replace } from '../../core/dom.js'
import { LIMITS } from '../../core/domain.js'
import { formatDateTime } from '../../core/format.js'
import { toaster } from '../../ui/toast.js'
import { avatar, callout } from '../../ui/widgets.js'

export class Conversation {
  element
  #view
  #ticketId
  #region
  #composer = el('div')
  #mode = ''

  /** @param {import('../View.js').View} view */
  constructor(view, ticketId) {
    this.#view = view
    this.#ticketId = ticketId
    this.#region = view.region({
      count: 3,
      load: () => view.api.tickets.comments(ticketId),
      render: (comments) => (comments.length
        ? el('ol', { class: 'feed', role: 'list' }, ...comments.map((comment) => el('li', {}, avatar(comment.authorName),
          el('div', {}, el('p', { class: 'small' }, el('strong', {}, comment.authorName), el('span', { class: 'muted' }, ` ${formatDateTime(comment.createdAt)}`)), el('p', { class: 'pre' }, comment.content)))))
        : el('p', { class: 'small muted' }, 'Nenhuma mensagem ainda.')),
    })
    this.element = el('section', { class: 'section' },
      el('div', { class: 'head' }, el('h2', {}, 'Conversa'), el('span', { class: 'small muted' }, icon('lock', 14), ' Entre solicitante e responsável · guardada cifrada')),
      this.#region.element,
      this.#composer)
  }

  get region() {
    return this.#region
  }

  /** Mostra o campo, o aviso de leitura ou nada, conforme o chamado e quem está vendo. */
  sync(ticket) {
    const me = this.#view.session.user.id
    const isRequester = ticket.requesterId === me
    const participant = isRequester || ticket.assigneeId === me
    const mode = ticket.status === 'CLOSED' ? 'closed' : participant ? 'write' : 'read'
    if (mode === this.#mode) return
    this.#mode = mode
    if (mode === 'closed') replace(this.#composer, callout('info', 'lock', 'Chamado encerrado: a conversa fica disponível só para leitura.'))
    else if (mode === 'read') replace(this.#composer, el('p', { class: 'small muted' }, 'Só o solicitante e o responsável escrevem aqui. Você acompanha a conversa.'))
    else replace(this.#composer, this.#form((isRequester ? ticket.assigneeName : ticket.requesterName)?.split(' ')[0]))
  }

  #form(counterpart) {
    const key = `centraldesk:mensagem:${this.#ticketId}`
    const text = el('textarea', { class: 'control', rows: 3, maxlength: LIMITS.comment, 'aria-label': 'Escrever mensagem', placeholder: counterpart ? `Escreva uma mensagem para ${counterpart}…` : 'Escreva uma mensagem…' })
    const send = el('button', { type: 'submit', class: 'btn btn--primary' }, 'Enviar')
    let sending = false
    text.value = sessionStorage.getItem(key) ?? ''
    const refresh = () => { send.disabled = sending || !text.value.trim() }
    refresh()

    const form = el('form', {
      class: 'form',
      onsubmit: async (event) => {
        event.preventDefault()
        const content = text.value.trim()
        if (!content || sending) return
        sending = true
        send.textContent = 'Enviando…'
        send.classList.add('is-busy')
        refresh()
        try {
          await this.#view.api.tickets.comment(this.#ticketId, content)
          text.value = ''
          sessionStorage.removeItem(key)
          await this.#region.reload({ silent: true })
        } catch (error) {
          toaster.error(errorMessage(error))
        } finally {
          sending = false
          send.textContent = 'Enviar'
          send.classList.remove('is-busy')
          refresh()
        }
      },
    }, text, el('div', { class: 'row row--between' }, el('span', { class: 'small muted' }, 'Ctrl + Enter envia.'), send))

    text.addEventListener('input', () => { sessionStorage.setItem(key, text.value); refresh() })
    text.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) form.requestSubmit()
    })
    return form
  }
}
