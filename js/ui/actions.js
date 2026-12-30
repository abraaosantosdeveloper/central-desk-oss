// @ts-check
// Botões acumulados viram menu de três pontinhos.
import { compact, el, icon, iconButton, onBreakpoint, onPress, replace } from '../core/dom.js'
import { modal } from './Modal.js'
import { option } from './widgets.js'

/**
 * @typedef {object} Action
 * @property {string} label
 * @property {string} icon
 * @property {() => any} run
 * @property {boolean} [primary]  uma por tela: fica sempre visível
 * @property {boolean} [neutral]  a principal em cinza, em vez da cor de destaque
 * @property {boolean} [danger]
 * @property {boolean} [disabled]
 * @property {string} [hint]      explica a opção, ou por que está desativada
 * @property {boolean} [screen]   abre outra tela na mesma janela (não fecha antes)
 * @property {{ title: string, description: string, label: string }} [confirm]
 */

/** Tela de confirmação para ações que pedem certeza. O foco começa em "Cancelar". */
export function confirmScreen({ title, description, label, danger = false, onConfirm }) {
  const cancel = el('button', { type: 'button', class: 'btn', autofocus: true, onclick: () => modal.back() }, 'Cancelar')
  const confirm = el('button', { type: 'button', class: danger ? 'btn btn--danger' : 'btn btn--primary', onclick: onPress(run) }, label)
  const screen = { title, content: el('div', { class: 'form' }, el('p', {}, description), el('div', { class: 'modal__actions' }, cancel, confirm)) }

  // A janela só fecha quando a ação termina: o giro no botão mostra que está acontecendo
  async function run() {
    cancel.disabled = true
    await onConfirm()
    if (modal.current === screen) modal.finish()
  }

  return screen
}

/** Executa a ação, confirmando na mesma janela quando for preciso. @param {Action} action */
export function runAction(action) {
  if (action.screen) return action.run()
  if (!action.confirm) {
    if (modal.depth) modal.finish()
    return action.run()
  }
  const screen = confirmScreen({ ...action.confirm, danger: action.danger, onConfirm: action.run })
  if (modal.depth) modal.push(screen)
  else modal.open(screen)
}

/** Lista de ações como opções. @param {Action[]} actions */
export const actionList = (actions) =>
  el('div', { class: 'options' }, ...actions.map((action) => option({ ...action, chevron: !!(action.confirm || action.screen), onclick: () => runAction(action) })))

/** O botão ⋮. @param {Action[]} actions */
export function actionMenu(actions, label = 'Mais ações') {
  const button = iconButton('moreVertical', label, () => modal.open({ title: label, content: actionList(actions) }))
  button.setAttribute('aria-haspopup', 'dialog')
  return button
}

/** Barra de ações de uma tela: a principal visível; no computador cabe mais uma; o resto vai para o ⋮. */
export class ActionBar {
  element = el('div', { class: 'actionbar' })
  /** @type {Action[]} */
  #actions = []

  constructor(signal, actions = []) {
    onBreakpoint(compact, () => this.#render(), signal)
    this.set(actions)
  }

  /** @param {Action[]} actions */
  set(actions) {
    this.#actions = actions
    this.#render()
  }

  #render() {
    const primary = this.#actions.find((action) => action.primary)
    const others = this.#actions.filter((action) => action !== primary)
    // Um botão sozinho não é acúmulo: fica à vista também no celular
    const inline = others.length === 1 && (!compact.matches || !primary)
    const button = (action, extra) =>
      el('button', { type: 'button', class: `btn ${extra}`, disabled: action.disabled, title: action.hint, onclick: onPress(() => runAction(action)) }, icon(action.icon, 16), action.label)
    replace(this.element,
      inline && button(others[0], ''),
      primary && button(primary, primary.neutral ? '' : 'btn--primary'),
      !inline && others.length > 0 && actionMenu(others))
  }
}
