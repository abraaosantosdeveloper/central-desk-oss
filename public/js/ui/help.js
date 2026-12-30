// @ts-check
// Ajuda e documentação: temas curtos na mesma janela.
import { el } from '../core/dom.js'
import { modal } from './Modal.js'
import { option } from './widgets.js'

const TOPICS = [
  { title: 'Abrir um chamado', body: 'Use "Novo chamado". Dê um título curto, escolha categoria e prioridade e conte o que aconteceu.\nO rascunho fica salvo neste navegador até você enviar.' },
  { title: 'Situações do chamado', body: 'Aberto: aguarda na fila.\nEm andamento: alguém assumiu.\nEncerrado: tem uma resolução. Pode ser reaberto em até 7 dias, no máximo 3 vezes.' },
  { title: 'Atender chamados', body: 'Na "Fila de atendimento", toque em Assumir. Você conversa com o solicitante no próprio chamado e encerra contando o que foi feito.', handlerOnly: true },
  { title: 'Atualização dos dados', body: 'As telas consultam o servidor a cada 1 minuto enquanto a página está à vista, e de novo quando você volta a ela. Para atualizar antes, use o botão ao lado do horário.' },
  { title: 'Atalhos do teclado', body: '/ abre a busca.\nEsc fecha a janela ou volta uma tela.\nCtrl + Enter envia a mensagem do chamado.' },
  { title: 'Problemas para entrar', body: 'Depois de 5 senhas erradas, a conta é bloqueada e só um administrador libera.\nEsqueceu a senha? Use "Esqueci minha senha" na tela de entrada.' },
  { title: 'Sobre o CentralDesk', body: 'Software de código aberto, sob a licença MIT.\nDesenvolvido por Abraão Filipi dos Santos.' },
]

export function openHelp(session) {
  const topics = TOPICS.filter((topic) => !topic.handlerOnly || session.canHandle)
  modal.open({
    title: 'Ajuda',
    content: el('div', { class: 'options' }, ...topics.map((topic) =>
      option({ label: topic.title, chevron: true, onclick: () => modal.push({ title: topic.title, content: el('p', { class: 'pre' }, topic.body) }) }))),
  })
}
