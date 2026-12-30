// @ts-check
import { el } from '../core/dom.js'

export const brand = () =>
  el('span', { class: 'shell__brand' },
    el('img', { class: 'mark', src: '/favicon.svg', alt: '', width: 28, height: 28 }),
    el('span', { class: 'brand__text' }, 'CentralDesk'))
