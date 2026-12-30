// @ts-check
// Esqueleto das telas sem login: marca no topo, coluna estreita no meio.
import { el, icon } from '../../core/dom.js'
import { errorMessage, ApiError } from '../../api/ApiError.js'
import { brand } from '../../ui/brand.js'
import { toaster } from '../../ui/toast.js'
import { View } from '../View.js'

export class AuthView extends View {
  layout({ title, lead = '', iconName = '', steps = null, current = 0 }, ...content) {
    return el('div', { class: 'auth' },
      el('header', { class: 'auth__header' }, brand()),
      el('main', { class: 'auth__main' },
        steps && el('ol', { class: 'steps', role: 'list', 'aria-label': 'Etapas' }, ...steps.map((label, index) =>
          el('li', { class: index <= current ? 'is-done' : '', 'aria-current': index === current ? 'step' : undefined }, `${index + 1}. ${label}`))),
        iconName && el('span', { class: 'auth__icon' }, icon(iconName, 24)),
        el('div', { class: 'auth__head' }, el('h1', { tabindex: '-1' }, title), lead && el('p', { class: 'muted' }, lead)),
        ...content))
  }

  /** Envia um código e devolve quantos segundos esperar antes de pedir outro. */
  async sendCode(send, fallback = 'Enviamos um novo código para o seu e-mail.') {
    try {
      const response = await send()
      toaster.success(response?.message ?? fallback)
      return 60
    } catch (error) {
      toaster.error(errorMessage(error))
      return error instanceof ApiError ? (error.retryAfter ?? 0) : 0
    }
  }

  /** Para onde ir depois de entrar: só caminhos deste site. */
  get redirectTarget() {
    const redirect = this.query.get('redirect') ?? ''
    return /^\/(?![/\\])/.test(redirect) ? redirect : '/'
  }

  get redirectSuffix() {
    const redirect = this.query.get('redirect')
    return redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''
  }
}
