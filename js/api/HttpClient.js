// @ts-check
import { ApiError } from './ApiError.js'
import { Emitter } from '../core/Emitter.js'

// No 401 destas rotas não há o que renovar: ou são o próprio login, ou o 401 significa outra coisa.
const NO_REFRESH = ['/auth/login', '/auth/login/tfa', '/auth/login/tfa/resend', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/email/verify', '/auth/email/resend', '/auth/password/forgot', '/auth/password/reset']
const TIMEOUT_MS = 30_000
// Uma resposta recente serve a quem pedir a mesma coisa (menu, avisos e tela pedem em comum)
const REUSE_MS = 3_000

/** Único ponto que fala com a rede. Quando o acesso vence, renova a sessão UMA vez e repete a chamada. */
export class HttpClient {
  #apiUrl
  /** Emite true quando o servidor não responde e false quando volta. */
  availability = new Emitter()
  /** Emite true enquanto há uma gravação em andamento, para a barra de progresso. */
  saving = new Emitter()
  #writes = 0
  /** Chamado quando a sessão não pode ser renovada. */
  onSessionExpired = () => {}
  /** Chamado quando a API avisa que a conta deixou de estar ativa. */
  onAccountInactive = () => {}
  #refreshing = null
  /** @type {Map<string, { at: number, body: Promise<string> }>} */
  #recent = new Map()

  /** @param {string} [apiUrl] endereço da API quando ela está em outra porta; vazio usa a mesma origem */
  constructor(apiUrl = '') {
    this.#apiUrl = apiUrl.replace(/\/$/, '')
  }

  /**
   * Publicado, o vercel.json repassa: /auth/* vai sem prefixo porque a API grava o cookie de renovação
   * com Path=/auth; o resto passa por /api. No computador a chamada vai direto para a API.
   */
  #urlOf(path) {
    if (this.#apiUrl) return `${this.#apiUrl}${path}`
    return path.startsWith('/auth/') ? path : `/api${path}`
  }

  /** Esquece o que já foi buscado: a próxima leitura vai ao servidor. */
  forget() {
    this.#recent.clear()
  }

  get(path, query) { return this.#json(path, { query }) }
  post(path, body) { return this.#json(path, { method: 'POST', body }) }
  put(path, body) { return this.#json(path, { method: 'PUT', body }) }
  patch(path, body) { return this.#json(path, { method: 'PATCH', body }) }
  delete(path, body) { return this.#json(path, { method: 'DELETE', body }) }

  /** Arquivo binário (planilha) com o nome sugerido pela API. */
  async download(path) {
    const response = await this.#send(path, {})
    const disposition = response.headers.get('Content-Disposition') ?? ''
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
    const plain = /filename="?([^";]+)"?/i.exec(disposition)
    return { blob: await response.blob(), fileName: encoded ? decodeURIComponent(encoded[1].trim()) : (plain?.[1].trim() ?? '') }
  }

  async #json(path, options) {
    const read = !options.method || options.method === 'GET'
    const text = await (read ? this.#reuse(path, options) : this.#text(path, options))
    // Cada chamada recebe sua cópia: quem ordenar uma lista não mexe na dos outros
    return text ? JSON.parse(text) : undefined
  }

  async #text(path, options) {
    const response = await this.#send(path, options)
    return response.status === 204 ? '' : response.text()
  }

  /** Junta leituras iguais: as simultâneas viram uma só, e a resposta vale por três segundos. */
  #reuse(path, options) {
    const params = Object.entries(options.query ?? {})
      .filter(([key, value]) => value !== undefined && value !== null && value !== '' && !(key === 'page' && value === 0))
      .sort(([a], [b]) => a.localeCompare(b))
    const key = `${path}?${new URLSearchParams(params.map(([name, value]) => [name, String(value)]))}`
    const found = this.#recent.get(key)
    if (found && Date.now() - found.at < REUSE_MS) return found.body
    const body = this.#text(path, options)
    this.#recent.set(key, { at: Date.now(), body })
    body.catch(() => this.#recent.delete(key))
    return body
  }

  async #send(path, options) {
    const writes = !!options.method && options.method !== 'GET'
    if (writes) {
      this.forget()
      this.saving.emit(++this.#writes > 0)
    }
    try {
      return await this.#request(path, options)
    } finally {
      if (writes) {
        // O que foi lido durante a gravação pode estar velho
        this.forget()
        this.saving.emit(--this.#writes > 0)
      }
    }
  }

  async #request(path, options) {
    let response = await this.#fetch(path, options)
    if (response.status === 401 && !NO_REFRESH.includes(path)) {
      if (await this.#refresh()) response = await this.#fetch(path, options)
      if (response.status === 401) this.onSessionExpired()
    }
    if (response.ok) return response
    const error = await ApiError.fromResponse(response)
    if (error.isUnavailable) this.availability.emit(true)
    if (error.code === 'account-not-active') this.onAccountInactive()
    throw error
  }

  // Uma renovação por vez: duas simultâneas fariam a API detectar "reuso" e derrubar a sessão
  #refresh() {
    this.#refreshing ??= fetch(this.#urlOf('/auth/refresh'), { method: 'POST', credentials: 'include' })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => { this.#refreshing = null })
    return this.#refreshing
  }

  async #fetch(path, { method = 'GET', body, query }) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
    }
    const search = params.size ? `?${params}` : ''
    try {
      const response = await fetch(`${this.#urlOf(path)}${search}`, {
        method,
        credentials: 'include',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (response.status < 500) this.availability.emit(false)
      return response
    } catch {
      this.availability.emit(true)
      throw new ApiError({ status: 0 })
    }
  }
}
