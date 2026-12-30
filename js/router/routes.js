// @ts-check
// guest: só sem login. open: logado, mas fora da área com menu. can: permissão exigida.
import { ActivityView } from '../views/ActivityView.js'
import { ApprovalsView } from '../views/admin/ApprovalsView.js'
import { CategoriesView } from '../views/admin/CategoriesView.js'
import { LiveView } from '../views/admin/LiveView.js'
import { MetricsView } from '../views/admin/MetricsView.js'
import { UsersView } from '../views/admin/UsersView.js'
import { ConfirmEmailView } from '../views/auth/ConfirmEmailView.js'
import { ForgotPasswordView } from '../views/auth/ForgotPasswordView.js'
import { LoginCodeView } from '../views/auth/LoginCodeView.js'
import { LoginView } from '../views/auth/LoginView.js'
import { RegisterView } from '../views/auth/RegisterView.js'
import { RequiredPasswordView } from '../views/auth/RequiredPasswordView.js'
import { HomeView } from '../views/HomeView.js'
import { ProfileView } from '../views/ProfileView.js'
import { AllTicketsView } from '../views/tickets/AllTicketsView.js'
import { BoardView } from '../views/tickets/BoardView.js'
import { MyTicketsView } from '../views/tickets/MyTicketsView.js'
import { NewTicketView } from '../views/tickets/NewTicketView.js'
import { QueueView } from '../views/tickets/QueueView.js'
import { TicketDetailView } from '../views/tickets/TicketDetailView.js'

export const routes = [
  { path: '/', view: HomeView, title: 'Início' },
  { path: '/notificacoes', view: ActivityView, title: 'Notificações' },
  { path: '/chamados', view: MyTicketsView, title: 'Meus chamados' },
  { path: '/chamados/novo', view: NewTicketView, title: 'Novo chamado' },
  { path: '/chamados/:id', view: TicketDetailView, title: 'Chamado' },
  { path: '/fila', view: QueueView, title: 'Fila de atendimento', can: 'canHandle' },
  { path: '/atendimentos', view: BoardView, title: 'Meus atendimentos', can: 'canHandle' },
  { path: '/todos-os-chamados', view: AllTicketsView, title: 'Chamados', can: 'canOverview' },
  { path: '/painel-ao-vivo', view: LiveView, title: 'Painel ao vivo', can: 'canOverview' },
  { path: '/metricas', view: MetricsView, title: 'Métricas', can: 'canOverview' },
  { path: '/perfil', view: ProfileView, title: 'Meu perfil' },
  { path: '/usuarios', view: UsersView, title: 'Usuários', can: 'isAdmin' },
  { path: '/aprovacoes', view: ApprovalsView, title: 'Aprovações', can: 'isAdmin' },
  { path: '/categorias', view: CategoriesView, title: 'Categorias', can: 'isAdmin' },
  { path: '/login', view: LoginView, title: 'Entrar', guest: true },
  { path: '/login/codigo', view: LoginCodeView, title: 'Código de verificação', guest: true },
  { path: '/confirmar-email', view: ConfirmEmailView, title: 'Confirme seu e-mail', guest: true },
  { path: '/esqueci-senha', view: ForgotPasswordView, title: 'Esqueci minha senha', guest: true },
  { path: '/criar-conta', view: RegisterView, title: 'Criar conta', guest: true },
  { path: '/criar-senha', view: RequiredPasswordView, title: 'Defina sua nova senha', open: true },
]
