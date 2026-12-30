// @ts-check
// Encerrar, reabrir, editar e reatribuir: tudo na mesma janela.
import { ApiError, errorMessage } from '../../api/ApiError.js'
import { busy, el, replace, reveal } from '../../core/dom.js'
import { LIMITS, reopenDeadline, ticketCode } from '../../core/domain.js'
import { formatDate } from '../../core/format.js'
import { Field, Form } from '../../ui/forms.js'
import { modal } from '../../ui/Modal.js'
import { toaster } from '../../ui/toast.js'
import { avatar, button, callout, skeleton, stateBox } from '../../ui/widgets.js'

export class TicketDialogs {
  #api
  #catalog
  #done

  /**
   * @param {{ api: import('../../api/Api.js').Api, catalog: import('../../services/Catalog.js').Catalog }} services
   * @param {(ticket: any) => void} done  recebe o chamado atualizado (ou null para recarregar)
   */
  constructor({ api, catalog }, done) {
    this.#api = api
    this.#catalog = catalog
    this.#done = done
  }

  close(ticket) {
    const resolution = new Field({ name: 'resolution', label: 'Resolução (obrigatória)', type: 'textarea', maxlength: LIMITS.resolution, counter: true })
    this.#open(`Encerrar chamado ${ticketCode(ticket)}`, {
      intro: `Conte o que foi feito. O solicitante vê a resolução e pode reabrir em até ${LIMITS.reopenDays} dias.`,
      fields: [resolution],
      submit: 'Encerrar chamado',
      busyLabel: 'Encerrando…',
      validate: () => (resolution.value.trim() ? {} : { resolution: 'Conte o que foi feito.' }),
      send: () => this.#api.tickets.close(ticket.id, resolution.value.trim()),
      success: 'Chamado encerrado.',
    })
  }

  reopen(ticket) {
    const reason = new Field({ name: 'reason', label: 'O que ainda não está resolvido?', type: 'textarea', maxlength: LIMITS.reopenMax, counter: true, hint: `Pelo menos ${LIMITS.reopenMin} caracteres. O motivo entra na conversa.` })
    this.#open(`Reabrir chamado ${ticketCode(ticket)}`, {
      intro: `O chamado volta para ${ticket.assigneeName ?? 'a fila'} se a pessoa ainda puder atender. Dá para reabrir até ${formatDate(reopenDeadline(ticket.closedAt).toISOString())}, no máximo 3 vezes.`,
      fields: [reason],
      submit: 'Reabrir',
      busyLabel: 'Reabrindo…',
      validate: () => (reason.value.trim().length >= LIMITS.reopenMin ? {} : { reason: `Explique em pelo menos ${LIMITS.reopenMin} caracteres.` }),
      send: () => this.#api.tickets.reopen(ticket.id, reason.value.trim()),
      success: 'Chamado reaberto.',
    })
  }

  async edit(ticket) {
    let categories, priorities
    try {
      [categories, priorities] = await Promise.all([this.#catalog.categories(), this.#catalog.priorities()])
    } catch (error) {
      return toaster.error(errorMessage(error))
    }
    // A categoria atual pode ter sido arquivada: continua na lista
    const list = categories.some((item) => item.id === ticket.category.id) ? categories : [ticket.category, ...categories]
    const title = new Field({ name: 'title', label: 'Título', value: ticket.title, maxlength: LIMITS.title })
    const category = new Field({ name: 'categoryId', label: 'Categoria', value: ticket.category.id, options: list.map((item) => ({ value: item.id, label: item.label })) })
    const priority = new Field({ name: 'priorityId', label: 'Prioridade', value: String(ticket.priority.id), options: priorities.map((item) => ({ value: String(item.id), label: item.label })) })
    const description = new Field({ name: 'description', label: 'Descrição', type: 'textarea', rows: 6, value: ticket.description, maxlength: LIMITS.description })
    this.#open('Editar chamado', {
      intro: 'Dá para editar enquanto ninguém assumiu o chamado.',
      fields: [title, category, priority, description],
      submit: 'Salvar',
      busyLabel: 'Salvando…',
      validate: () => ({ ...(!title.value.trim() && { title: 'Informe o título.' }), ...(!description.value.trim() && { description: 'Informe a descrição.' }) }),
      send: () => this.#api.tickets.update(ticket.id, { title: title.value.trim(), description: description.value.trim(), categoryId: category.value, priorityId: Number(priority.value) }),
      success: 'Chamado atualizado.',
    })
  }

  reassign(ticket) {
    const content = el('div', {}, skeleton('list', 4))
    modal.open({ title: 'Reatribuir chamado', content })
    this.#api.tickets.assignees().then(
      (people) => reveal(content, this.#assigneeForm(ticket, people)),
      (error) => replace(content, stateBox(errorMessage(error), button('Tentar de novo', () => this.reassign(ticket)), 'alert')))
  }

  #assigneeForm(ticket, people) {
    let chosen = ''
    const error = el('div', { role: 'alert' })
    const submit = el('button', { type: 'submit', class: 'btn btn--primary' }, 'Reatribuir')
    return el('form', {
      class: 'form',
      onsubmit: async (event) => {
        event.preventDefault()
        if (!chosen) return replace(error, callout('danger', 'alert', 'Escolha quem vai assumir.'))
        const name = people.find((person) => person.id === chosen)?.fullName
        const failure = await busy(submit, this.#run(() => this.#api.tickets.reassign(ticket.id, chosen), `Chamado reatribuído para ${name}.`))
        if (failure) replace(error, callout('danger', 'alert', failure))
      },
    },
    el('p', {}, 'Quem assume passa a ser o responsável.'),
    el('fieldset', { class: 'choices' }, el('legend', { class: 'sr-only' }, 'Novo responsável'), ...people.map((person) => {
      const current = person.id === ticket.assigneeId
      return el('label', { class: current ? 'choice is-disabled' : 'choice' },
        el('input', { type: 'radio', name: 'responsavel', value: person.id, disabled: current, onchange: () => { chosen = person.id; replace(error) } }),
        avatar(person.fullName), el('span', { class: 'choice__name' }, person.fullName),
        el('span', { class: 'small muted' }, current ? 'responsável atual' : `${person.inProgress} em andamento`))
    })),
    error,
    el('div', { class: 'form__actions' }, button('Cancelar', () => modal.close()), submit))
  }

  #open(title, { intro, fields, submit, busyLabel, validate, send, success }) {
    const form = new Form({
      fields,
      content: [el('p', {}, intro), ...fields.map((field) => field.element)],
      submit,
      busyLabel,
      validate,
      secondary: button('Cancelar', () => modal.close()),
      onSubmit: async () => {
        const ticket = await send()
        modal.finish()
        toaster.success(success)
        this.#done(ticket)
      },
      onError: (error) => this.#stale(error),
    })
    modal.open({ title, content: form.element, isDirty: () => form.dirty })
  }

  /** O chamado mudou enquanto a janela estava aberta: fecha, avisa e recarrega. */
  #stale(error) {
    if (!(error instanceof ApiError) || (error.status !== 409 && error.status !== 404)) return false
    modal.finish()
    toaster.error(error.message)
    this.#done(null)
    return true
  }

  /** @returns {Promise<string>} mensagem de erro, ou vazio quando deu certo */
  async #run(action, success) {
    try {
      const ticket = await action()
      modal.finish()
      toaster.success(success)
      this.#done(ticket)
      return ''
    } catch (error) {
      return this.#stale(error) ? '' : errorMessage(error)
    }
  }
}
