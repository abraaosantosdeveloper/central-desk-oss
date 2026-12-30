// @ts-check
// Abas entre as visualizações de chamados. No celular o menu principal já faz esse papel.
import { el, icon } from '../../core/dom.js'

/** @param {import('../../services/Session.js').Session} session */
export function viewTabs(session, current) {
  const tabs = [
    session.canHandle && ['/fila', 'Fila de atendimento', 'inbox'],
    session.canHandle && ['/atendimentos', 'Meus atendimentos', 'board'],
    ['/chamados', 'Meus chamados', 'doc'],
    session.canOverview && ['/todos-os-chamados', session.isAdmin ? 'Todos os chamados' : 'Chamados do setor', 'layers'],
  ].filter(Boolean)
  return el('nav', { class: 'tabs desktop-only', 'aria-label': 'Visualizações' }, ...tabs.map(([href, label, name]) =>
    el('a', { href, class: href === current ? 'is-active' : '', 'aria-current': href === current ? 'page' : undefined }, icon(name, 16), label)))
}
