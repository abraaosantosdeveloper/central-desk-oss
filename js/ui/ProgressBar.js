// @ts-check
// Barra no topo enquanto algo está sendo gravado, mesmo depois que a janela de confirmação fecha.
import { el } from '../core/dom.js'

export class ProgressBar {
  element = el('div', { class: 'progress', role: 'progressbar', 'aria-label': 'Salvando', hidden: true })

  /** @param {import('../core/Emitter.js').Emitter} saving */
  constructor(saving) {
    saving.subscribe((active) => { this.element.hidden = !active })
  }
}
