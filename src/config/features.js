
const parseEnvBool = (value) => value === 'true'

export const FEATURES = Object.freeze({
  iaChat: parseEnvBool(import.meta.env.VITE_FEATURE_IA_CHAT),
  previsaoEstoque: parseEnvBool(import.meta.env.VITE_FEATURE_PREVISAO_ESTOQUE),
  irrigacaoIA: parseEnvBool(import.meta.env.VITE_FEATURE_IRRIGACAO_IA),
  dashboardResumo: parseEnvBool(import.meta.env.VITE_FEATURE_DASHBOARD_RESUMO),
  ocrImagem: parseEnvBool(import.meta.env.VITE_FEATURE_OCR_IMAGEM)
})

export default FEATURES