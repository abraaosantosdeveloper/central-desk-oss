// @ts-check
// Regras e rótulos de chamados e contas. A API aplica as mesmas regras; aqui é só para orientar a pessoa.

export const ROLES = {
  admin: 'ROLE_ADMIN',
  handler: 'TICKET_HANDLER',
  coordinator: 'COORDINATOR',
  passwordChange: 'PASSWORD_CHANGE_REQUIRED',
}

export const LIMITS = { title: 120, description: 5000, comment: 5000, resolution: 2000, reopenMin: 10, reopenMax: 1000, reopenDays: 7 }

export const STATUS_LABELS = { OPEN: 'Aberto', IN_PROGRESS: 'Em andamento', CLOSED: 'Encerrado' }

export const PRIORITY_HINTS = {
  1: 'Pedido ou melhoria sem prazo apertado.',
  2: 'Atrapalha, mas dá para seguir por outro caminho.',
  3: 'Você está impedido, sem alternativa.',
  4: 'O trabalho de um setor está parado.',
}

export const CATEGORY_SWATCHES = ['#2B59C3', '#0F766E', '#7C3AED', '#C2410C', '#B45309', '#BE185D', '#6F6E69']

/** "#1042" pelo número; sem número (base antiga), o começo do id. */
export const ticketCode = (ticket) => (ticket.number ? `#${ticket.number}` : `#${ticket.id.slice(0, 8).toUpperCase()}`)

export const reopenDeadline = (closedAt) => new Date(new Date(closedAt).getTime() + LIMITS.reopenDays * 86_400_000)
export const withinReopenWindow = (closedAt) => !!closedAt && Date.now() <= reopenDeadline(closedAt).getTime()

export const ACCOUNT_STATUS = {
  ACTIVE: { label: 'Ativa', tone: 'success' },
  BLOCKED: { label: 'Bloqueada', tone: 'danger' },
  PENDING_VERIFICATION: { label: 'Confirmando e-mail', tone: 'progress' },
  DEACTIVATED: { label: 'Desativada', tone: 'closed' },
  ANONYMIZED: { label: 'Anonimizada', tone: 'closed' },
}

export const PRIVILEGE_LABELS = { ADMIN: 'Administrador', COORDINATOR: 'Coordenador', COLLABORATOR: 'Colaborador' }

export function privilegeOf(user) {
  if (user.admin) return 'ADMIN'
  return user.coordinator ? 'COORDINATOR' : 'COLLABORATOR'
}

export function accountRoleLabel(user) {
  if (user.admin) return 'Administrador'
  if (user.coordinator) return user.ticketHandler ? 'Coordenador · atende' : 'Coordenador'
  return user.ticketHandler ? 'Atendente' : 'Colaborador'
}
