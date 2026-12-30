// @ts-check
// Gráficos simples em HTML e CSS.
import { el } from '../core/dom.js'
import { formatNumber } from '../core/format.js'

/** Barras horizontais. @param {{ label: string, count: number }[]} items */
export function bars(items) {
  const max = Math.max(1, ...items.map((item) => item.count))
  return el('ol', { class: 'bars', role: 'list' }, ...items.map((item) => el('li', {},
    el('span', { class: 'truncate', title: item.label }, item.label),
    el('span', { class: 'meter__track', 'aria-hidden': 'true' }, el('span', { style: `width:${(item.count / max) * 100}%` })),
    el('strong', {}, formatNumber(item.count)))))
}

/** Colunas de abertos e encerrados, com tabela equivalente para leitor de tela. */
export function columnChart(series) {
  const max = Math.max(1, ...series.flatMap((item) => [item.opened, item.closed]))
  const every = Math.max(1, Math.ceil(series.length / 8))
  return el('figure', { class: 'chart' },
    el('figcaption', { class: 'row small muted' },
      el('span', { class: 'chart__key' }, 'Abertos'), el('span', { class: 'chart__key chart__key--closed' }, 'Encerrados'), el('span', {}, `Máximo: ${max}`)),
    el('div', { class: 'chart__plot', 'aria-hidden': 'true' }, ...series.map((item, index) =>
      el('div', { class: 'chart__col', title: `${item.label}: ${item.opened} abertos, ${item.closed} encerrados` },
        el('div', { class: 'chart__bars' }, el('span', { style: `height:${(item.opened / max) * 100}%` }), el('span', { style: `height:${(item.closed / max) * 100}%` })),
        el('span', { class: 'chart__label' }, index % every ? '' : item.label)))),
    // A tabela vai dentro de um bloco: sozinha, ela ignora o tamanho do sr-only e estica a página
    el('div', { class: 'sr-only' }, el('table', {}, el('tbody', {}, ...series.map((item) => el('tr', {}, el('th', {}, item.label), el('td', {}, `${item.opened} abertos`), el('td', {}, `${item.closed} encerrados`)))))))
}
