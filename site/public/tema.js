// Tema antes da primeira pintura: a escolha salva (chave "tema") ou a do sistema, acompanhada ao vivo no automático.
;(function () {
  var m = matchMedia('(prefers-color-scheme: light)')
  function aplicar() {
    var t = null
    try {
      t = localStorage.getItem('tema')
    } catch {
      // sem armazenamento: fica o tema do sistema
    }
    document.documentElement.dataset.tema =
      t === 'claro' || t === 'escuro' ? t : m.matches ? 'claro' : 'escuro'
  }
  aplicar()
  // Link com busca: o CSS esconde a tela inicial pronta até o resultado abrir.
  if (/^#(alugar&|comprar&|busca=)/.test(location.hash)) document.documentElement.dataset.busca = ''
  m.addEventListener('change', aplicar)
})()
