// @ts-check
// Pedidos para entrar no setor de atendimento.
import { errorMessage } from '../../api/ApiError.js'
import { el, replace } from '../../core/dom.js'
import { formatDateTime } from '../../core/format.js'
import { confirmScreen } from '../../ui/actions.js'
import { modal } from '../../ui/Modal.js'
import { toaster } from '../../ui/toast.js'
import { avatar, button, section, stateBox, tag } from '../../ui/widgets.js'
import { View } from '../View.js'

export class ApprovalsView extends View {
  #requests
  #decided = []
  #history = el('div')
  #busy = false

  render() {
    this.#requests = this.region({ count: 3, load: () => this.api.admin.departmentRequests(), render: (requests) => this.#list(requests) })
    this.live(this.#requests)
    return this.page(
      this.header({
        title: 'Aprovações',
        subtitle: `Pedidos para entrar em ${this.context.config.supportTeamName}. Quem é aprovado passa a atender; quem é recusado continua no departamento Geral.`,
        crumbs: [{ label: 'Administração' }, { label: 'Aprovações' }],
        live: true,
      }),
      el('div', { class: 'narrow stack' }, this.#requests.element, this.#history))
  }

  #list(requests) {
    if (!requests.length) return stateBox('Nenhum pedido aguardando.')
    return el('ol', { class: 'rows', role: 'list' }, ...requests.map((request) => el('li', { class: 'setting' },
      avatar(request.userName, 40),
      el('div', { class: 'setting__text' },
        el('strong', {}, request.userName),
        el('span', { class: 'small muted' }, request.userEmail),
        el('span', { class: 'small' }, `Pediu ${request.departmentName} · ${formatDateTime(request.createdAt)}`)),
      el('div', { class: 'row' },
        button('Recusar', () => this.#confirmReject(request)),
        button('Aprovar', () => this.#decide(request, true), 'btn--primary')))))
  }

  #confirmReject(request) {
    modal.open(confirmScreen({
      title: `Recusar o pedido de ${request.userName}?`,
      description: 'A pessoa continua no departamento Geral, pode abrir chamados normalmente e pode pedir de novo depois.',
      label: 'Recusar pedido',
      onConfirm: () => this.#decide(request, false),
    }))
  }

  async #decide(request, approve) {
    if (this.#busy) return
    this.#busy = true
    try {
      await (approve ? this.api.admin.approve(request.id) : this.api.admin.reject(request.id))
      this.#decided.unshift({ request, approve })
      toaster.success(approve ? `${request.userName} agora faz parte de ${request.departmentName}.` : `Pedido de ${request.userName} recusado.`)
      this.#drawHistory()
    } catch (error) {
      toaster.error(errorMessage(error))
    } finally {
      this.#busy = false
      await this.#requests.reload({ silent: true })
      this.context.activity.sync()
    }
  }

  // A API não lista o histórico: mostramos só o que foi decidido nesta visita
  #drawHistory() {
    replace(this.#history, section('Analisados agora há pouco', el('ul', { class: 'rows', role: 'list' }, ...this.#decided.map(({ request, approve }) =>
      el('li', { class: 'setting' }, el('span', { class: 'setting__text' }, request.userName), tag(approve ? 'Aprovado' : 'Recusado', approve ? 'success' : 'closed'))))))
  }
}
