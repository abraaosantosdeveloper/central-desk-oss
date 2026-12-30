// @ts-check
// A única janela do sistema. Abrir outra coisa empilha uma TELA dentro dela:
// a atual desliza e some, a nova entra no mesmo sentido. No celular a janela sobe do rodapé.
import { el, iconButton } from '../core/dom.js'

/** @typedef {{ title: string, content: Node, isDirty?: () => boolean }} Screen */

export class Modal {
  /** @type {{ screen: Screen, pane: HTMLElement }[]} */
  #stack = []
  #asking = false
  #frame = el('div', { class: 'modal__frame' })
  #dialog = el('dialog', { class: 'modal' }, this.#frame)

  constructor() {
    document.body.append(this.#dialog)
    this.#dialog.addEventListener('cancel', (event) => { // tecla Esc
      event.preventDefault()
      if (this.#stack.length > 1) this.back()
      else this.close()
    })
    this.#dialog.addEventListener('click', (event) => event.target === this.#dialog && this.close())
  }

  /** A tela que está à vista. */
  get current() {
    return this.#stack.at(-1)?.screen
  }

  get depth() {
    return this.#stack.length
  }

  /** @param {Screen} screen */
  open(screen) {
    this.#reset()
    this.#frame.replaceChildren()
    this.push(screen)
    if (!this.#dialog.open) this.#dialog.showModal()
  }

  /** @param {Screen} screen */
  push(screen) {
    const pane = this.#buildPane(screen, this.#stack.length > 0)
    this.#stack.push({ screen, pane })
    this.#show(pane, 1)
  }

  back() {
    if (this.#stack.length < 2) return this.close()
    this.#stack.pop()
    this.#asking = false
    this.#show(this.#stack[this.#stack.length - 1].pane, -1)
  }

  /** Troca a tela do topo por outra, sem guardar a anterior. @param {Screen} screen */
  swap(screen) {
    this.#stack.pop()
    this.push(screen)
  }

  /** Fecha sem perguntar. */
  finish() {
    this.#reset()
    if (this.#dialog.open) this.#dialog.close()
    // O conteúdo só sai depois do esmaecimento, para a janela não esvaziar à vista
    setTimeout(() => { if (!this.#dialog.open) this.#frame.replaceChildren() }, 280)
  }

  /** Fecha; se há texto digitado, pede confirmação antes. */
  close() {
    if (this.#asking) return this.back()
    if (!this.#stack.some((item) => item.screen.isDirty?.())) return this.finish()
    const keep = el('button', { type: 'button', class: 'btn', onclick: () => this.back() }, 'Continuar escrevendo')
    const discard = el('button', { type: 'button', class: 'btn btn--danger', onclick: () => this.finish() }, 'Descartar')
    this.push({
      title: 'Descartar o que você escreveu?',
      content: el('div', { class: 'form' }, el('p', {}, 'O texto não foi enviado e será perdido.'), el('div', { class: 'modal__actions' }, keep, discard)),
    })
    this.#asking = true
    keep.focus({ preventScroll: true })
  }

  #reset() {
    this.#stack = []
    this.#asking = false
  }

  /** Monta a tela uma vez só: ao voltar, o mesmo elemento reaparece com os dados. */
  #buildPane(screen, canGoBack) {
    return el('section', { class: 'modal__pane' },
      el('header', { class: 'modal__head' },
        canGoBack && iconButton('chevronLeft', 'Voltar', () => this.back()),
        el('h2', { class: 'modal__title', tabindex: '-1' }, screen.title),
        iconButton('close', 'Fechar', () => this.close())),
      el('div', { class: 'modal__content' }, screen.content))
  }

  /** @param {HTMLElement} next @param {1 | -1} way 1 avança (direita para a esquerda), -1 volta */
  #show(next, way) {
    const previous = /** @type {HTMLElement | null} */ (this.#frame.querySelector('.modal__pane:not([data-leaving])'))
    const timing = { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    next.removeAttribute('data-leaving')
    next.inert = false
    this.#frame.append(next)
    // Só depois de anexar: uma tela fora da página não informa a animação de saída que ainda a segura
    next.getAnimations().forEach((animation) => animation.cancel())
    this.#dialog.setAttribute('aria-label', next.querySelector('h2')?.textContent ?? '')
    if (!previous || previous === next) return
    previous.setAttribute('data-leaving', '')
    // Enquanto sai, a tela anterior não recebe toque nem foco
    previous.inert = true
    next.animate([{ transform: `translateX(${100 * way}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], timing)
    previous
      .animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-100 * way}%)`, opacity: 0 }], { ...timing, fill: 'forwards' })
      .finished.then(() => previous.hasAttribute('data-leaving') && previous.remove(), () => {})
    next.querySelector('h2')?.focus({ preventScroll: true })
  }
}

export const modal = new Modal()
