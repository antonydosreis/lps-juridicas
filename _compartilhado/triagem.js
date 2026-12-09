/*
 * Triagem antes do WhatsApp. A página declara, em <script type="application/json" data-triagem-config>:
 *   mensagem   primeira frase da mensagem do WhatsApp
 *   final      última linha da mensagem, para a pessoa completar (opcional)
 *   perguntas  [{ id, titulo, rotulo, pularSe: { id: [valores] }, opcoes: [{ valor, texto, fora, encerra }] }]
 *              fora = motivo que encerra sem WhatsApp; encerra = já pode ir para o WhatsApp
 *   regras     [{ se: { id: valor }, fora }] para o que só se decide juntando respostas
 *   motivos    { fora: 'explicação mostrada à pessoa' }
 * As respostas não são guardadas: só vão no texto da mensagem que a própria pessoa envia.
 */
;(function () {
  var raiz = document.querySelector('[data-triagem]')
  var fonte = document.querySelector('[data-triagem-config]')
  if (!raiz || !fonte) return

  var config = JSON.parse(fonte.textContent)
  var buscar = function (nome) { return raiz.querySelector('[data-triagem-' + nome + ']') }
  var passo = buscar('passo')
  var apto = buscar('apto')
  var fora = buscar('fora')
  var link = buscar('whatsapp')
  var respostas = {}
  var caminho = []
  var comecou = false

  function registrar(evento, dados) {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push(Object.assign({ event: evento }, dados))
  }

  function combina(condicao) {
    return Object.keys(condicao).every(function (id) {
      return respostas[id] && [].concat(condicao[id]).indexOf(respostas[id].valor) !== -1
    })
  }

  function proximaPergunta(inicio) {
    for (var i = inicio; i < config.perguntas.length; i++) {
      var pergunta = config.perguntas[i]
      if (!pergunta.pularSe || !combina(pergunta.pularSe)) return i
    }
    return -1
  }

  function mostrar(bloco, focar) {
    ;[passo, apto, fora].forEach(function (item) { item.hidden = item !== bloco })
    if (!focar) return
    bloco.querySelector('.triagem-titulo').focus({ preventScroll: true })
    if (raiz.getBoundingClientRect().top < 0) raiz.scrollIntoView({ block: 'start' })
  }

  function mostrarPergunta(indice, focar) {
    var pergunta = config.perguntas[indice]
    buscar('contador').textContent = 'Pergunta ' + (indice + 1) + ' de ' + config.perguntas.length
    buscar('progresso').style.width = (indice / config.perguntas.length) * 100 + '%'
    buscar('pergunta').textContent = pergunta.titulo
    buscar('voltar').hidden = caminho.length === 0

    var opcoes = buscar('opcoes')
    opcoes.textContent = ''
    pergunta.opcoes.forEach(function (opcao) {
      var botao = document.createElement('button')
      botao.type = 'button'
      botao.className = 'triagem-opcao'
      botao.textContent = opcao.texto
      botao.addEventListener('click', function () { responder(indice, opcao) })
      opcoes.appendChild(botao)
    })
    mostrar(passo, focar)
  }

  function responder(indice, opcao) {
    if (!comecou) registrar('triagem_inicio', {})
    comecou = true
    respostas[config.perguntas[indice].id] = opcao
    caminho.push(indice)

    var regra = (config.regras || []).filter(function (item) { return combina(item.se) })[0]
    var motivo = opcao.fora || (regra && regra.fora)
    if (motivo) return encerrarFora(motivo)

    var proxima = opcao.encerra ? -1 : proximaPergunta(indice + 1)
    if (proxima === -1) return encerrarApto()
    mostrarPergunta(proxima, true)
  }

  function encerrarFora(motivo) {
    registrar('triagem_resultado', { resultado: 'fora', motivo: motivo })
    buscar('motivo').textContent = config.motivos[motivo]
    mostrar(fora, true)
  }

  function encerrarApto() {
    registrar('triagem_resultado', { resultado: 'apto' })
    var linhas = config.perguntas
      .filter(function (pergunta) { return respostas[pergunta.id] })
      .map(function (pergunta) { return '- ' + pergunta.rotulo + ': ' + respostas[pergunta.id].texto })
    var texto = config.mensagem + '\n\n' + linhas.join('\n') + (config.final ? '\n\n' + config.final : '')
    link.href = link.href.split('?')[0] + '?text=' + encodeURIComponent(texto)
    mostrar(apto, true)
  }

  function voltar() {
    var indice = caminho.pop()
    if (indice === undefined) return
    delete respostas[config.perguntas[indice].id]
    mostrarPergunta(indice, true)
  }

  raiz.querySelectorAll('[data-triagem-voltar]').forEach(function (botao) { botao.addEventListener('click', voltar) })
  mostrarPergunta(0, false)

  var flutuante = document.querySelector('.triagem-flutuante')
  if (flutuante && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entradas) {
      flutuante.classList.toggle('-escondido', entradas[0].isIntersecting)
    }).observe(raiz)
  }
})()
