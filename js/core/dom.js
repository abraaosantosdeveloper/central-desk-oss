// @ts-check
import { ICONS } from './icons.js'

/** Os mesmos cortes usados no CSS. */
export const compact = window.matchMedia('(max-width: 640px)')
export const medium = window.matchMedia('(max-width: 900px)')

/**
 * Cria um elemento. Texto entra sempre como texto (nunca como HTML), o que evita injeção de código.
 * @param {string} tag
 * @param {Record<string, any>} [attrs]
 * @param {...any} children
 * @returns {any}
 */
export function el(tag, attrs = {}, ...children) {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === false || value === null) continue
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value)
    // Pelo CSSOM, e não por atributo, para a CSP não precisar liberar estilo inline
    else if (name === 'style') element.style.cssText = value
    // Endereços de tela ('/fila') viram '#/fila', inclusive para abrir em outra aba
    else if (name === 'href' && String(value).startsWith('/')) element.setAttribute(name, `#${value}`)
    else element.setAttribute(name, value === true ? '' : String(value))
  }
  append(element, ...children)
  return element
}

/** Acrescenta filhos, ignorando false, null e undefined. */
export function append(element, ...children) {
  for (const child of children.flat()) {
    if (child === false || child === null || child === undefined || child === '') continue
    element.append(typeof child === 'number' ? String(child) : child)
  }
  return element
}

/** Troca todo o conteúdo do elemento. */
export function replace(element, ...children) {
  element.replaceChildren()
  return append(element, ...children)
}

/** Troca o esqueleto pelo conteúdo com um esmaecimento. */
export function reveal(element, ...children) {
  replace(element, ...children)
  element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
  return element
}

/** Mostra o giro no botão e impede outro toque enquanto a tarefa não termina. */
export async function busy(button, task) {
  button.classList.add('is-busy')
  button.setAttribute('aria-busy', 'true')
  button.disabled = true
  try {
    return await task
  } finally {
    button.classList.remove('is-busy')
    button.removeAttribute('aria-busy')
    button.disabled = false
  }
}

/** Liga o giro sozinho quando a ação do clique é assíncrona. */
export const onPress = (action) => (event) => {
  const target = event.currentTarget
  const result = action(event)
  if (result instanceof Promise) busy(target, result)
}

/** @param {string} name @param {number} [size] */
export function icon(name, size = 18) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const attrs = { 'aria-hidden': 'true', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': name === 'moreVertical' ? 3 : 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, String(value))
  for (const d of ICONS[name] ?? []) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}

/** Botão só com ícone: o nome é obrigatório, para leitor de tela e dica do mouse. */
export function iconButton(name, label, onclick) {
  return el('button', { type: 'button', class: 'btn btn--icon', 'aria-label': label, title: label, onclick }, icon(name, 20))
}

/** Reage à mudança de largura enquanto o sinal da tela estiver vivo. */
export function onBreakpoint(query, callback, signal) {
  query.addEventListener('change', callback, { signal })
}
