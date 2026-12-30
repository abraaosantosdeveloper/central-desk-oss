// @ts-check
export const onlyDigits = (value) => value.replace(/\D/g, '')
export const normalizeEmail = (email) => email.trim().toLowerCase()
export const normalizeCode = (code) => onlyDigits(code).slice(0, 6)
export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value))

export const PASSWORD_HINT = '8 a 72 caracteres, com ao menos uma letra e um número.'

/** As mesmas regras da API. */
export function passwordRules(password) {
  return {
    length: password.length >= 8 && password.length <= 72,
    letter: /\p{L}/u.test(password),
    digit: /\d/.test(password),
  }
}

export const isStrongPassword = (password) => Object.values(passwordRules(password)).every(Boolean)

/** Máscara 000.000.000-00 enquanto a pessoa digita. */
export function formatCpf(value) {
  const d = onlyDigits(value).slice(0, 11)
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2')
}

export function maskCpf(value) {
  const d = onlyDigits(value ?? '')
  return d.length === 11 ? `•••.${d.slice(3, 6)}.${d.slice(6, 9)}-••` : '—'
}

export function isValidCpf(value) {
  const d = onlyDigits(value)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const checkDigit = (length) => {
    let sum = 0
    for (let i = 0; i < length; i++) sum += Number(d[i]) * (length + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return checkDigit(9) === Number(d[9]) && checkDigit(10) === Number(d[10])
}
