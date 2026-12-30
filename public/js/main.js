// @ts-check
import { App } from './app.js'

const DEFAULTS = { apiUrl: '', supportTeamName: 'TI & Suporte', emailPlaceholder: 'nome@exemplo.com' }

/** O nome da equipe de atendimento e o exemplo de e-mail vêm de config.json. No computador, a API é a da porta 8080. */
async function loadConfig() {
  try {
    const response = await fetch('/config.json')
    return { ...DEFAULTS, ...(response.ok ? await response.json() : {}) }
  } catch {
    return DEFAULTS
  }
}

const config = await loadConfig()
// Mesmo host da página (localhost ou 127.0.0.1): assim os cookies continuam sendo do mesmo site
if (!config.apiUrl && ['localhost', '127.0.0.1'].includes(location.hostname)) config.apiUrl = `http://${location.hostname}:8080`

new App(document.getElementById('app'), config).start()
