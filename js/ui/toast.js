// @ts-check
// Avisos rápidos: toda ação recebe um retorno. Erros ficam até a pessoa fechar.
import { el, icon, iconButton } from '../core/dom.js'

class Toaster {
  #region = el('div', { class: 'toasts', 'aria-live': 'polite' })

  success(message) { this.#show('success', 'check', message) }
  info(message) { this.#show('info', 'info', message) }
  error(message) { this.#show('error', 'alert', message) }

  #show(kind, iconName, message) {
    if (!this.#region.isConnected) document.body.append(this.#region)
    if ([...this.#region.children].some((child) => child.textContent === message)) return
    const toast = el('div', { class: `toast toast--${kind}`, role: kind === 'error' ? 'alert' : 'status' }, icon(iconName), el('span', { class: 'toast__text' }, message))
    const close = iconButton('close', 'Fechar aviso', () => this.#dismiss(toast))
    close.className = 'toast__button'
    toast.append(close)
    this.#region.append(toast)
    if (kind !== 'error') setTimeout(() => this.#dismiss(toast), 5000)
  }

  #dismiss(toast) {
    toast.classList.add('is-leaving')
    setTimeout(() => toast.remove(), 220)
  }
}

export const toaster = new Toaster()
