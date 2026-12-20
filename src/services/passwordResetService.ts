// "Esqueci minha senha" pelo Supabase Auth: o e-mail de recuperação traz um
// código de 6 dígitos ({{ .Token }} no modelo "Reset Password" do Supabase).
import { supabase } from '@/lib/supabase'

export interface PasswordResetResponse {
  sent?: boolean
  valid?: boolean
  message: string
}

// Enquanto a recuperação está em andamento, a sessão aberta pelo código não
// deve entrar no sistema (o AuthContext consulta esta marca).
const RECOVERY_FLAG = 'soma_password_recovery'
const setRecovery = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(RECOVERY_FLAG, '1')
    else sessionStorage.removeItem(RECOVERY_FLAG)
  } catch {
    /* navegação privada sem storage */
  }
}
export const isPasswordRecoveryActive = (): boolean => {
  try {
    return sessionStorage.getItem(RECOVERY_FLAG) === '1'
  } catch {
    return false
  }
}

const GENERIC =
  'Se o e-mail estiver cadastrado, você receberá um código de verificação em instantes.'

/** Etapa 1: pede o código por e-mail. A resposta é sempre genérica. */
export const requestPasswordResetCode = async (email: string): Promise<PasswordResetResponse> => {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase())
  if (error && error.status === 429) {
    throw new Error('Muitas tentativas. Aguarde um minuto e tente novamente.')
  }
  return { sent: true, message: GENERIC }
}

/** Etapa 2a: valida o código (abre uma sessão temporária de recuperação). */
export const verifyPasswordResetCode = async (
  email: string,
  code: string,
): Promise<PasswordResetResponse> => {
  setRecovery(true)
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code.trim(),
    type: 'recovery',
  })
  if (error) {
    setRecovery(false)
    throw new Error('Código inválido ou expirado. Solicite um novo código.')
  }
  return { valid: true, message: 'Código confirmado.' }
}

/** Etapa 2b: grava a nova senha e encerra a sessão de recuperação. */
export const confirmPasswordReset = async (
  email: string,
  code: string,
  password: string,
  confirmPassword: string,
): Promise<PasswordResetResponse> => {
  if (password !== confirmPassword) throw new Error('As senhas não conferem.')
  if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.')
  const { data } = await supabase.auth.getSession()
  if (!data.session) await verifyPasswordResetCode(email, code)
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error('Não foi possível redefinir a senha. Solicite um novo código.')
  await supabase.auth.signOut()
  setRecovery(false)
  return { valid: true, message: 'Senha redefinida com sucesso. Entre com a nova senha.' }
}
