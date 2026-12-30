// @ts-check
// Campos e formulários: rótulo, ajuda, contador, erro ao lado do campo e envio sem duplicar.
import { ApiError, errorMessage } from '../api/ApiError.js'
import { el, icon, iconButton, replace } from '../core/dom.js'
import { normalizeCode, passwordRules } from '../core/validation.js'
import { callout } from './widgets.js'

let nextId = 0

export class Field {
  element
  control
  #error = el('span', { class: 'field__error' })

  /** `name` é o mesmo nome usado nos erros da API. */
  constructor({ name, label, type = 'text', value = '', hint = '', maxlength = 0, rows = 5, options = null, counter = false, format = null, attrs = {} }) {
    this.name = name
    const id = `campo-${name}-${++nextId}`
    const common = { id, class: 'control', name, 'aria-describedby': `${id}-ajuda`, maxlength: maxlength || undefined, ...attrs }
    if (options) this.control = el('select', common, ...options.map((item) => el('option', { value: item.value, disabled: item.disabled }, item.label)))
    else if (type === 'textarea') this.control = el('textarea', { ...common, rows })
    else this.control = el('input', { ...common, type })
    this.control.value = value
    if (format) this.control.addEventListener('input', () => { this.control.value = format(this.control.value) })

    const count = counter && el('span', { class: 'field__count' }, `${this.control.value.length} de ${maxlength}`)
    this.control.addEventListener('input', () => {
      this.setError('')
      if (count) count.textContent = `${this.control.value.length} de ${maxlength}`
    })

    this.element = el('div', { class: 'field' },
      el('label', { class: 'field__label', for: id }, label),
      type === 'password' ? this.#withReveal() : this.control,
      el('div', { class: 'field__foot', id: `${id}-ajuda` }, this.#error, hint && el('span', {}, hint), count))
  }

  get value() { return this.control.value }
  set value(next) { this.control.value = next }

  setError(message) {
    this.#error.textContent = message
    this.control.setAttribute('aria-invalid', String(!!message))
  }

  #withReveal() {
    const toggle = iconButton('eye', 'Mostrar senha', () => {
      const show = this.control.type === 'password'
      this.control.type = show ? 'text' : 'password'
      toggle.setAttribute('aria-label', show ? 'Esconder senha' : 'Mostrar senha')
      toggle.title = show ? 'Esconder senha' : 'Mostrar senha'
      replace(toggle, icon(show ? 'eyeOff' : 'eye', 20))
    })
    return el('div', { class: 'field__reveal' }, this.control, toggle)
  }
}

/** Código de 6 dígitos em seis caixas. Colar o código inteiro preenche todas. */
export class CodeField {
  name
  element
  #boxes
  #error = el('span', { class: 'field__error', role: 'alert' })

  constructor({ name = 'code', label = 'Código de verificação' } = {}) {
    this.name = name
    this.#boxes = Array.from({ length: 6 }, (_, index) => el('input', {
      class: 'code__box', inputmode: 'numeric', autocomplete: index ? 'off' : 'one-time-code', 'aria-label': `Dígito ${index + 1}`,
      oninput: (event) => this.#typed(index, event.target.value),
      onkeydown: (event) => this.#key(index, event),
      onfocus: (event) => event.target.select(),
    }))
    this.element = el('fieldset', { class: 'code' }, el('legend', { class: 'field__label' }, label),
      el('div', { class: 'code__boxes' }, ...this.#boxes), el('span', { class: 'field__foot' }, 'Você pode colar o código inteiro no primeiro campo.'), this.#error)
  }

  get value() {
    return this.#boxes.map((box) => box.value).join('')
  }

  set value(next) {
    const digits = normalizeCode(next)
    this.#boxes.forEach((box, index) => { box.value = digits[index] ?? '' })
  }

  setError(message) {
    this.#error.textContent = message
    this.#boxes.forEach((box) => box.setAttribute('aria-invalid', String(!!message)))
  }

  #typed(index, text) {
    const digits = normalizeCode(text)
    if (digits.length > 1) {
      this.value = this.value.slice(0, index) + digits
      this.#boxes[Math.min(index + digits.length, 5)].focus()
      return
    }
    this.#boxes[index].value = digits
    if (digits) this.#boxes[index + 1]?.focus()
  }

  #key(index, event) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (move) return this.#boxes[index + move]?.focus()
    if (event.key === 'Backspace' && !this.#boxes[index].value && index) {
      event.preventDefault()
      this.#boxes[index - 1].value = ''
      this.#boxes[index - 1].focus()
    }
  }
}

/** Lista de regras da senha, marcada enquanto a pessoa digita. */
export function passwordChecklist(field) {
  const rules = [['length', 'Entre 8 e 72 caracteres'], ['letter', 'Ao menos uma letra'], ['digit', 'Ao menos um número']]
  const list = el('ul', { class: 'rules', role: 'list' })
  const draw = () => {
    const met = passwordRules(field.value)
    replace(list, ...rules.map(([key, label]) => el('li', { class: met[key] ? 'is-met' : '' }, icon(met[key] ? 'check' : 'circle', 16), label)))
  }
  field.control.addEventListener('input', draw)
  draw()
  return list
}

export class Form {
  element
  #fields
  #submit
  #error = el('div', { class: 'form__error' })
  #busy = false
  #dirty = false

  /**
   * fields: Field ou CodeField · submit: texto do botão · validate: erros por campo ·
   * onError: devolva true se já tratou o erro · content: nós na ordem em que aparecem.
   * @param {Record<string, any>} options
   */
  constructor({ fields, submit, busyLabel = 'Enviando…', validate = () => ({}), onSubmit, onError = undefined, content = null, secondary = null, danger = false, block = false }) {
    this.#fields = fields
    this.#submit = el('button', { type: 'submit', class: `btn ${danger ? 'btn--danger' : 'btn--primary'}${block ? ' btn--block' : ''}` }, submit)
    this.element = el('form', { class: 'form', novalidate: true, oninput: () => { this.#dirty = true } },
      ...(content ?? fields.map((field) => field.element)),
      this.#error,
      el('div', { class: block ? 'form__actions form__actions--block' : 'form__actions' }, secondary, this.#submit))
    this.element.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (this.#busy) return
      this.setError('')
      if (!this.showErrors(validate())) return
      this.#busy = true
      this.#submit.disabled = true
      this.#submit.textContent = busyLabel
      this.#submit.classList.add('is-busy')
      try {
        await onSubmit()
        this.#dirty = false
      } catch (error) {
        if (!(error instanceof ApiError)) console.error(error)
        if (onError?.(error)) return
        if (error instanceof ApiError) this.showErrors(error.fieldErrors)
        this.setError(errorMessage(error))
      } finally {
        this.#busy = false
        this.#submit.disabled = false
        this.#submit.textContent = submit
        this.#submit.classList.remove('is-busy')
      }
    })
  }

  get dirty() { return this.#dirty }
  get submitButton() { return this.#submit }

  setError(message) {
    replace(this.#error, message && callout('danger', 'alert', message))
  }

  /** Mostra os erros em cada campo e leva o foco ao primeiro. @returns {boolean} true se não há erro */
  showErrors(errors) {
    for (const field of this.#fields) field.setError(errors[field.name] ?? '')
    const first = this.#fields.find((field) => errors[field.name])
    first?.element.querySelector('input, select, textarea')?.focus()
    return Object.keys(errors).length === 0
  }
}

/** Botão de reenviar com contagem regressiva. `send` devolve quantos segundos esperar. */
export function resendButton({ label = 'Reenviar código', wait = 0, send, signal }) {
  const element = el('button', { type: 'button', class: 'btn btn--ghost' }, label)
  let remaining = 0
  let timer
  const tick = () => {
    element.disabled = remaining > 0
    element.textContent = remaining > 0 ? `${label} em ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : label
    if (remaining-- > 0) timer = setTimeout(tick, 1000)
  }
  const start = (seconds) => {
    clearTimeout(timer)
    remaining = Math.ceil(seconds)
    tick()
  }
  element.addEventListener('click', async () => {
    element.disabled = true
    element.classList.add('is-busy')
    const seconds = await send()
    element.classList.remove('is-busy')
    start(seconds)
  })
  signal?.addEventListener('abort', () => clearTimeout(timer), { once: true })
  if (wait) start(wait)
  return element
}
