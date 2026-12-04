import { ref, watch } from 'vue'

const isOpen = ref(false)
const CHAVE = 'greentech.menu_recolhido'

function lerRecolhido() {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

const recolhido = ref(lerRecolhido())
watch(recolhido, (valor) => {
  try {
    localStorage.setItem(CHAVE, valor ? '1' : '0')
  } catch {
    return
  }
})

export function useSidebar() {
  function toggle() {
    isOpen.value = !isOpen.value
  }
  function close() {
    isOpen.value = false
  }
  function open() {
    isOpen.value = true
  }
  function alternarRecolhido() {
    recolhido.value = !recolhido.value
  }

  return { isOpen, toggle, close, open, recolhido, alternarRecolhido }
}
