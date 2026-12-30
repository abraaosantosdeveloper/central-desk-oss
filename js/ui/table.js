// @ts-check
// Tabela no computador; cartões no celular (cada célula leva o nome da coluna).
import { append, el } from '../core/dom.js'

/**
 * @typedef {{ label: string, render: (row: any) => any, main?: boolean, actions?: boolean, numeric?: boolean }} Column
 * @param {{ caption: string, columns: Column[], rows: any[], rowClass?: (row: any) => string }} options
 */
export function table({ caption, columns, rows, rowClass = () => '' }) {
  const cellClass = (column) => [column.main && 'is-main', column.actions && 'is-actions', column.numeric && 'is-numeric'].filter(Boolean).join(' ')
  return el('table', { class: 'data' },
    el('caption', { class: 'sr-only' }, caption),
    el('thead', {}, el('tr', {}, ...columns.map((column) =>
      el('th', { scope: 'col', class: cellClass(column) }, column.actions ? el('span', { class: 'sr-only' }, column.label) : column.label)))),
    el('tbody', {}, ...rows.map((row) => el('tr', { class: rowClass(row) }, ...columns.map((column) =>
      append(el('td', { class: cellClass(column), 'data-label': column.main || column.actions ? undefined : column.label }), column.render(row)))))))
}

export function pagination({ page, totalPages, summary, onChange }) {
  const go = (label, target, disabled) => el('button', { type: 'button', class: 'btn', disabled, onclick: () => onChange(target) }, label)
  return el('div', { class: 'pagination' },
    el('span', { class: 'muted small', role: 'status' }, summary),
    totalPages > 1 && el('div', { class: 'pagination__nav' },
      go('Anterior', page - 1, page <= 0),
      el('span', { class: 'small' }, `${page + 1} de ${totalPages}`),
      go('Próxima', page + 1, page >= totalPages - 1)))
}
