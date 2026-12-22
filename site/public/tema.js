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
  m.addEventListener('change', aplicar)
})()
