// @ts-check
import { errorMessage } from '../../api/ApiError.js'
import { el, icon, replace, reveal } from '../../core/dom.js'
import { LIMITS, PRIORITY_HINTS, ticketCode } from '../../core/domain.js'
import { Field, Form } from '../../ui/forms.js'
import { toaster } from '../../ui/toast.js'
import { button, buttonLink, callout, definitions, skeleton } from '../../ui/widgets.js'
import { View } from '../View.js'
import { TicketDraft } from './TicketDraft.js'

export class NewTicketView extends View {
  #slot = el('div', {}, skeleton('field', 5))
  #saved = el('span', { class: 'small muted', role: 'status' })

  render() {
    this.#load()
    const head = this.header({ title: 'Novo chamado', crumbs: [{ label: 'Meus chamados', href: '/chamados' }, { label: 'Novo chamado' }], back: true })
    head.querySelector('.head__text').append(this.#saved)
    return this.page(head, el('div', { class: 'narrow' }, this.#slot))
  }

  async #load() {
    replace(this.#slot, skeleton('field', 5))
    try {
      const { catalog } = this.context
      const [categories, priorities, departments] = await Promise.all([catalog.categories(), catalog.priorities(), this.session.isAdmin ? catalog.departments() : []])
      reveal(this.#slot, this.#form(categories, priorities, departments))
    } catch (error) {
      replace(this.#slot, callout('danger', 'alert', errorMessage(error), ' ', button('Tentar de novo', () => this.#load())))
    }
  }

  #form(categories, priorities, departments) {
    const { user, isAdmin } = this.session
    const { supportTeamName } = this.context.config
    const draft = new TicketDraft(user.id)
    const saved = draft.read()
    const category = categories.some((item) => item.id === saved.categoryId) ? saved.categoryId : (categories[0]?.id ?? '')

    const title = new Field({ name: 'title', label: 'Título', value: saved.title ?? '', maxlength: LIMITS.title, counter: true, attrs: { placeholder: 'Ex.: Impressora do 2º andar sem toner' } })
    const categoryField = new Field({ name: 'categoryId', label: 'Categoria', options: categories.map((item) => ({ value: item.id, label: item.label })), value: category })
    const priority = new Field({ name: 'priorityId', label: 'Prioridade', options: priorities.map((item) => ({ value: String(item.id), label: item.label })), value: String(saved.priorityId ?? 2) })
    const description = new Field({ name: 'description', label: 'Descrição', type: 'textarea', rows: 8, value: saved.description ?? '', maxlength: LIMITS.description, counter: true, hint: 'Conte o que aconteceu, desde quando e o que você já tentou.' })
    const origin = isAdmin && new Field({ name: 'originDepartmentId', label: 'Setor de origem', value: user.departmentId, hint: 'Troque só para abrir o chamado em nome de outro setor.', options: departments.map((item) => ({ value: item.id, label: item.id === user.departmentId ? `${item.name} (o seu)` : item.name })) })

    const priorityHint = el('p', { class: 'small muted' })
    const showHint = () => { priorityHint.textContent = PRIORITY_HINTS[priority.value] ?? '' }
    priority.control.addEventListener('change', showHint)
    showHint()

    const form = new Form({
      fields: [title, categoryField, priority, description, ...(origin ? [origin] : [])],
      content: [
        title.element,
        origin ? origin.element : '',
        definitions([...(origin ? [] : [/** @type {[string, any]} */ (['Setor de origem', el('span', {}, icon('lock', 14), ` ${user.departmentName}`)])]), ['Setor de destino', supportTeamName]]),
        categoryField.element, priority.element, priorityHint, description.element,
        el('p', { class: 'small muted' }, 'Você é avisado quando alguém assumir o chamado, e pode editá-lo enquanto ele estiver na fila.'),
      ],
      submit: 'Abrir chamado',
      busyLabel: 'Abrindo…',
      secondary: buttonLink('/', 'Cancelar', '', 'btn--ghost'),
      validate: () => ({
        ...(!title.value.trim() && { title: 'Dê um título curto ao chamado.' }),
        ...(!categoryField.value && { categoryId: 'Escolha uma categoria.' }),
        ...(!description.value.trim() && { description: 'Conte o que aconteceu.' }),
      }),
      onSubmit: async () => {
        const created = await this.api.tickets.create({
          title: title.value.trim(),
          description: description.value.trim(),
          categoryId: categoryField.value,
          priorityId: Number(priority.value),
          // Só vai quando um administrador escolhe outro setor
          originDepartmentId: origin && origin.value !== user.departmentId ? origin.value : undefined,
        })
        draft.clear()
        toaster.success(`Chamado ${ticketCode(created)} aberto.`)
        this.context.router.replace(`/chamados/${created.id}`)
      },
    })

    const keep = () => {
      const stored = draft.write({ title: title.value, description: description.value, categoryId: categoryField.value, priorityId: Number(priority.value) })
      this.#saved.textContent = stored ? 'Rascunho salvo neste navegador' : ''
    }
    form.element.addEventListener('input', keep)
    form.element.addEventListener('change', keep)
    return form.element
  }
}
