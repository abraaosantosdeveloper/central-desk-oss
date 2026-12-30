// @ts-check
import { ApiError } from '../api/ApiError.js'
import { Emitter } from '../core/Emitter.js'
import { ROLES } from '../core/domain.js'
import { normalizeCode, normalizeEmail } from '../core/validation.js'

/** Quem está logado. Os tokens ficam em cookies HttpOnly: o JavaScript nunca os vê. */
export class Session {
  user = null
  checked = false
  /** Por que a pessoa foi mandada ao login: expired, deactivated, closed, code-expired. */
  endReason = ''
  /** E-mail à espera de um código. Só em memória. */
  pendingEmail = ''
  changes = new Emitter()
  #api
  #config

  /** @param {import('../api/Api.js').Api} api */
  constructor(api, config) {
    this.#api = api
    this.#config = config
  }

  get authenticated() { return this.user !== null }
  get isAdmin() { return this.#has(ROLES.admin) }
  get isHandler() { return this.#has(ROLES.handler) }
  get isCoordinator() { return this.#has(ROLES.coordinator) }
  get canOverview() { return this.isAdmin || this.isCoordinator }
  get canHandle() { return this.isHandler || this.isAdmin }
  get canTakeOwn() { return this.isAdmin || (this.isCoordinator && this.isHandler) }
  get mustChangePassword() { return this.#has(ROLES.passwordChange) }

  get roleLabel() {
    if (this.isAdmin) return 'Administração'
    if (this.isCoordinator) return 'Coordenação'
    return this.isHandler ? `Atendimento · ${this.#config.supportTeamName}` : 'Colaborador'
  }

  #has(role) {
    return this.user?.roles.includes(role) ?? false
  }

  /** Confere no servidor quem está logado. */
  async load() {
    try {
      this.user = await this.#api.account.me()
      this.checked = true
    } catch (error) {
      if (!(error instanceof ApiError) || (error.status !== 401 && error.status !== 403)) throw error
      this.checked = true
      this.end(error.status === 403 ? 'deactivated' : this.user ? 'expired' : this.endReason)
    }
  }

  end(reason = '') {
    const wasAuthenticated = this.authenticated
    this.user = null
    this.endReason = reason
    if (wasAuthenticated) this.changes.emit(this)
  }

  signIn(user) {
    this.user = user
    this.checked = true
    this.endReason = ''
    this.pendingEmail = ''
  }

  /** @returns {Promise<'signed-in' | 'code-required'>} */
  async login(email, password) {
    const normalized = normalizeEmail(email)
    const response = await this.#api.auth.login(normalized, password)
    if (response?.tfaRequired) {
      this.pendingEmail = normalized
      return 'code-required'
    }
    this.signIn(response)
    return 'signed-in'
  }

  async completeLogin(code, trust) {
    this.signIn(await this.#api.auth.completeLogin(normalizeCode(code), trust))
  }

  async verifyEmail(email, code) {
    this.signIn(await this.#api.auth.verifyEmail(normalizeEmail(email), normalizeCode(code)))
  }

  async logout() {
    try {
      await this.#api.auth.logout()
    } catch {
      // Sem resposta do servidor: a sessão deste navegador é encerrada mesmo assim
    }
    this.end()
  }
}
