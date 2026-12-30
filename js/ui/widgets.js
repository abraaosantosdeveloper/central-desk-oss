// @ts-check
// Peças pequenas de interface, sem estado.
import { append, el, icon, onPress } from '../core/dom.js'
import { ACCOUNT_STATUS, STATUS_LABELS } from '../core/domain.js'

const AVATAR_TONES = [['#E3E8F5', '#22356B'], ['#E5F0E8', '#1E5A35'], ['#F4E6DA', '#6B3410'], ['#EEE6F7', '#4E2A80'], ['#E2F0EF', '#14524D'], ['#F6E3EA', '#7A2142'], ['#EDEDEB', '#3F3E3A']]

/** Iniciais em um círculo. O mesmo nome tem sempre a mesma cor. */
export function avatar(name = '', size = 28) {
  const parts = name.split(/\s+/).filter(Boolean)
  const initials = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  const [bg, fg] = AVATAR_TONES[hash % AVATAR_TONES.length]
  return el('span', { class: 'avatar', 'aria-hidden': 'true', style: `width:${size}px;height:${size}px;font-size:${Math.max(10, Math.round(size * 0.39))}px;background:${bg};color:${fg}` }, initials)
}

export const tag = (label, tone) => el('span', { class: `tag tag--${tone}` }, label)
export const statusTag = (status) => tag(STATUS_LABELS[status], { OPEN: 'open', IN_PROGRESS: 'progress', CLOSED: 'closed' }[status])
export const accountTag = (status) => tag(ACCOUNT_STATUS[status].label, ACCOUNT_STATUS[status].tone)

export const categoryLabel = (category) =>
  el('span', { class: 'category' }, el('span', { class: 'dot', 'aria-hidden': 'true', style: `background:${category.color}` }), el('span', { class: 'truncate', title: category.label }, category.label))

/** Barrinhas de sinal: a forma diferencia a prioridade da situação (que é cor). */
export function priorityLabel(priority) {
  const level = Math.min(4, Math.max(1, priority.id))
  return el('span', { class: level >= 4 ? 'priority is-critical' : 'priority' },
    el('span', { class: 'priority__bars', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((bar) => el('span', { class: bar <= level ? 'is-on' : '' }))),
    priority.label)
}

export const callout = (tone, iconName, ...content) =>
  el('div', { class: `callout callout--${tone}`, role: tone === 'danger' ? 'alert' : 'status' }, icon(iconName), el('div', {}, ...content))

/** Aviso de lista vazia ou erro. */
export const stateBox = (message, action, role = 'status') => el('div', { class: 'state', role }, el('span', {}, message), action)

export const link = (href, label, className = '') => el('a', { href, class: className }, label)
export const buttonLink = (href, label, iconName, extra = '') => el('a', { href, class: `btn ${extra}` }, iconName && icon(iconName, 16), label)

export const button = (label, onclick, extra = '', iconName = '') =>
  el('button', { type: 'button', class: `btn ${extra}`, onclick: onPress(onclick) }, iconName && icon(iconName, 16), label)

/** Lista "rótulo: valor". @param {[string, any][]} rows */
export const definitions = (rows) => el('dl', { class: 'props' }, ...rows.flatMap(([term, value]) => [el('dt', {}, term), append(el('dd'), value)]))

export const section = (title, ...content) => el('section', { class: 'section' }, title && el('h2', {}, title), ...content)

/** Item de lista dentro de uma janela ou menu. */
export function option({ label, hint = '', icon: iconName = '', danger = false, disabled = false, chevron = false, check = undefined, onclick }) {
  return el('button', { type: 'button', class: danger ? 'option option--danger' : 'option', disabled, 'aria-pressed': check === undefined ? undefined : String(check), onclick },
    iconName && icon(iconName),
    el('span', { class: 'option__text' }, label, hint && el('span', { class: 'option__hint' }, hint)),
    check && icon('check'),
    chevron && icon('chevronRight', 16))
}

/** Esqueleto com brilho da esquerda para a direita. */
export function skeleton(shape = 'list', count = 5) {
  return el('div', { class: `skeletons skeletons--${shape}`, role: 'status', 'aria-label': 'Carregando' },
    ...Array.from({ length: count }, () => el('div', { class: `skeleton skeleton--${shape}` })))
}
