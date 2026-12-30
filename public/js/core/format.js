// @ts-check
const dateTime = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const clock = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const shortDay = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const longDay = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

export const formatDateTime = (iso) => dateTime.format(new Date(iso))
export const formatClock = (value) => clock.format(new Date(value))
export const formatDate = (iso) => date.format(new Date(iso))
export const formatNumber = (value) => value.toLocaleString('pt-BR')

export function formatToday(now = new Date()) {
  const text = longDay.format(now)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Duração legível: "14 min", "2 h 5 min", "3 d 4 h". */
export function formatDuration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`
  const days = Math.floor(hours / 24)
  return hours % 24 ? `${days} d ${hours % 24} h` : `${days} d`
}

/** Duração vinda da API em segundos; "—" quando não há dado. */
export const formatSeconds = (seconds) => (seconds === null || seconds === undefined ? '—' : formatDuration(seconds * 1000))

/** "agora", "há 27 min", "ontem", "há 3 dias". */
export function formatAgo(iso, now = new Date()) {
  const elapsed = now.getTime() - new Date(iso).getTime()
  if (elapsed < 60000) return 'agora'
  const hours = elapsed / 3_600_000
  if (hours < 24) return `há ${formatDuration(elapsed)}`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'ontem'
  return days < 30 ? `há ${days} dias` : shortDay.format(new Date(iso))
}

/** Tempo de espera, sem o "há". */
export const formatWaiting = (iso) => formatAgo(iso).replace(/^há /, '').replace(/(h) \d+ min$/, '$1')

export function greeting(now = new Date()) {
  const hour = now.getHours()
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'
}

/** AAAA-MM-DD no fuso do navegador. */
export function isoDay(value) {
  const pad = (number) => String(number).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

export function daysAgo(days, from = new Date()) {
  const value = new Date(from)
  value.setDate(value.getDate() - days)
  return value
}

export const plural = (count, one, many) => `${formatNumber(count)} ${count === 1 ? one : many}`

export const byName = (a, b) => (a.name ?? a.label).localeCompare(b.name ?? b.label, 'pt-BR')
