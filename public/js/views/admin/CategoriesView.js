// @ts-check
// Categorias dos chamados. Arquivar tira do formulário; chamados antigos continuam com ela.
import { errorMessage } from '../../api/ApiError.js'
import { el, replace } from '../../core/dom.js'
import { CATEGORY_SWATCHES } from '../../core/domain.js'
import { formatNumber } from '../../core/format.js'
import { ActionBar, actionMenu } from '../../ui/actions.js'
import { Field, Form } from '../../ui/forms.js'
import { modal } from '../../ui/Modal.js'
import { table } from '../../ui/table.js'
import { toaster } from '../../ui/toast.js'
import { button, stateBox } from '../../ui/widgets.js'
import { View } from '../View.js'

export class CategoriesView extends View {
  #list

  render() {
    this.#list = this.region({ count: 5, load: () => this.#load(), render: (rows) => this.#table(rows) })
    this.live(this.#list)
    const actions = new ActionBar(this.signal, [{ label: 'Nova categoria', icon: 'plus', primary: true, run: () => this.#edit() }])
    return this.page(
      this.header({ title: 'Categorias', subtitle: 'Organizam os chamados no formulário e nos filtros.', crumbs: [{ label: 'Administração' }, { label: 'Categorias' }], actions: actions.element }),
      el('div', { class: 'narrow' }, this.#list.element))
  }

  async #load() {
    const [categories, usage] = await Promise.all([this.api.catalog.categories(), this.api.catalog.categoryUsage()])
    const tickets = new Map(usage.map((item) => [item.categoryId, item.tickets]))
    return categories
      .map((category) => ({ ...category, tickets: tickets.get(category.id) ?? 0 }))
      .sort((a, b) => b.tickets - a.tickets || a.label.localeCompare(b.label, 'pt-BR'))
  }

  #table(rows) {
    if (!rows.length) return stateBox('Nenhuma categoria ativa.', button('Criar a primeira', () => this.#edit()))
    const max = Math.max(1, ...rows.map((row) => row.tickets))
    return table({
      caption: 'Categorias',
      rows,
      columns: [
        { label: 'Categoria', main: true, render: (row) => el('span', { class: 'category' }, el('span', { class: 'dot', style: `background:${row.color}` }), el('strong', {}, row.label)) },
        { label: 'Chamados', render: (row) => el('span', { class: 'meter' }, el('span', { class: 'meter__track', 'aria-hidden': 'true' }, el('span', { style: `width:${(row.tickets / max) * 100}%` })), formatNumber(row.tickets)) },
        {
          label: 'Ações',
          actions: true,
          render: (row) => actionMenu([
            { label: 'Editar', icon: 'edit', screen: true, run: () => modal.swap(this.#form(row)) },
            { label: 'Arquivar', icon: 'archive', run: () => this.#archive(row), confirm: { title: `Arquivar “${row.label}”?`, description: 'A categoria sai do formulário. Os chamados que já a usam continuam com ela.', label: 'Arquivar' } },
          ], `Opções de ${row.label}`),
        },
      ],
    })
  }

  #edit(category = null) {
    const screen = this.#form(category)
    modal.open(screen)
  }

  /** @returns {import('../../ui/Modal.js').Screen} */
  #form(category) {
    const label = new Field({ name: 'label', label: 'Nome', value: category?.label ?? '', maxlength: 60, attrs: { placeholder: 'Ex.: Telefonia' } })
    const color = new Field({ name: 'color', label: 'Outra cor', type: 'color', value: category?.color ?? CATEGORY_SWATCHES[0] })
    const swatches = el('div', { class: 'swatch-row', role: 'group', 'aria-label': 'Cores sugeridas' })
    const draw = () => replace(swatches, ...CATEGORY_SWATCHES.map((value) =>
      el('button', { type: 'button', class: 'color-swatch', 'aria-label': `Cor ${value}`, 'aria-pressed': String(value.toLowerCase() === color.value.toLowerCase()), onclick: () => { color.value = value; draw() } },
        el('span', { style: `background:${value}` }))))
    color.control.addEventListener('input', draw)
    draw()

    const form = new Form({
      fields: [label, color],
      content: [label.element, swatches, color.element],
      submit: category ? 'Salvar' : 'Criar categoria',
      busyLabel: 'Salvando…',
      secondary: button('Cancelar', () => modal.close()),
      validate: () => (label.value.trim() ? {} : { label: 'Dê um nome à categoria.' }),
      onSubmit: async () => {
        const data = { label: label.value.trim(), color: color.value.toUpperCase() }
        await (category ? this.api.catalog.updateCategory(category.id, data) : this.api.catalog.createCategory(data))
        modal.finish()
        toaster.success(category ? 'Categoria atualizada.' : `Categoria “${data.label}” criada.`)
        this.#changed()
      },
    })
    return { title: category ? 'Editar categoria' : 'Nova categoria', content: form.element, isDirty: () => form.dirty }
  }

  async #archive(category) {
    try {
      await this.api.catalog.removeCategory(category.id)
      toaster.success(`Categoria “${category.label}” arquivada.`)
    } catch (error) {
      toaster.error(errorMessage(error))
    }
    this.#changed()
  }

  #changed() {
    this.context.catalog.forget('categories')
    this.#list.reload({ silent: true })
  }
}
