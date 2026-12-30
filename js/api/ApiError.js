// @ts-check
/** Todo erro da API vira isto, com mensagem em português pronta para a tela. */
export class ApiError extends Error {
  constructor({ status, title = '', message = '', fieldErrors = {}, code = '', retryAfter = null }) {
    super(message || ApiError.fallback(status))
    this.name = 'ApiError'
    this.status = status
    this.title = title
    /** @type {Record<string, string>} */
    this.fieldErrors = fieldErrors
    this.code = code
    /** @type {number | null} */
    this.retryAfter = retryAfter
  }

  get isUnavailable() {
    return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504
  }

  static fallback(status) {
    if (status === 0) return 'Não foi possível falar com o servidor. Verifique sua conexão e tente de novo.'
    if (status === 401) return 'Sua sessão expirou. Entre novamente para continuar.'
    if (status === 403) return 'Você não tem permissão para fazer isso.'
    if (status === 404) return 'Não encontramos o que você procurava. Pode ter sido removido.'
    if (status === 409) return 'Essa ação não é mais possível: os dados mudaram. Atualize a página.'
    if (status === 429) return 'Muitas tentativas. Aguarde um pouco e tente de novo.'
    if (status >= 500) return 'O servidor teve um problema. Tente de novo em instantes.'
    return 'Não foi possível concluir a operação.'
  }

  static async fromResponse(response) {
    let problem = {}
    try {
      problem = JSON.parse(await response.text()) ?? {}
    } catch {
      // Corpo vazio ou que não é JSON: fica a mensagem padrão
    }
    const retry = Number(response.headers.get('Retry-After'))
    return new ApiError({
      status: response.status,
      title: problem.title,
      message: problem.detail,
      fieldErrors: problem.errors ?? {},
      code: problem.code,
      retryAfter: retry > 0 ? retry : null,
    })
  }
}

export const errorMessage = (error) => (error instanceof ApiError ? error.message : 'Algo deu errado. Tente de novo.')
