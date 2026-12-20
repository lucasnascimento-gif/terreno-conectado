import { useState } from 'react'
import { Mail, KeyRound, CheckCircle2, Loader2, ArrowLeft, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  requestPasswordResetCode,
  verifyPasswordResetCode,
  confirmPasswordReset,
} from '@/services/passwordResetService'
import { cn } from '@/lib/utils'

type ForgotStep = 'email' | 'code' | 'new-password' | 'done'

interface ForgotPasswordFlowProps {
  /** E-mail pré-preenchido a partir do campo de login, se houver. */
  initialEmail?: string
  /** Volta para o formulário de login. */
  onBack: () => void
  /** Chamado ao concluir o reset (tela de sucesso antes de voltar ao login). */
  onResetDone: () => void
}

/**
 * Fluxo "Esqueci minha senha" em etapas:
 *  1. e-mail cadastrado → envia código de 6 dígitos por e-mail;
 *  2. código + nova senha (com confirmação) → redefine e volta ao login.
 * A resposta do backend é genérica: nunca revela se o e-mail existe.
 */
export function ForgotPasswordFlow({
  initialEmail = '',
  onBack,
  onResetDone,
}: ForgotPasswordFlowProps) {
  const [step, setStep] = useState<ForgotStep>('email')
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmitEmail = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)
    try {
      const res = await requestPasswordResetCode(email)
      if (res.sent === false) {
        setError(res.message || 'Não foi possível enviar o código agora.')
      } else {
        setInfo(res.message)
        setStep('code')
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível enviar o código agora. Tente novamente.',
      )
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyCode = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)
    try {
      const res = await verifyPasswordResetCode(email, code)
      if (res.valid) {
        setInfo(res.message)
        setStep('new-password')
      } else {
        setError(res.message || 'Código inválido ou expirado.')
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Não foi possível validar o código.',
      )
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (ev: React.FormEvent) => {
    ev.preventDefault()
    setError('')
    setInfo('')
    if (password.length < 8) {
      setError('A nova senha deve ter no mínimo 8 caracteres.')
      return
    }
    if (password !== confirmPassword) {
      setError('As senhas não conferem.')
      return
    }
    setLoading(true)
    try {
      const res = await confirmPasswordReset(email, code, password, confirmPassword)
      if (res.valid) {
        setInfo(res.message)
        setStep('done')
      } else {
        setError(res.message || 'Não foi possível redefinir a senha.')
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Não foi possível redefinir a senha.',
      )
    } finally {
      setLoading(false)
    }
  }

  const handleDone = () => {
    onResetDone()
    onBack()
  }

  const handleResend = async () => {
    setError('')
    setInfo('')
    setLoading(true)
    try {
      const res = await requestPasswordResetCode(email)
      setInfo(res.message)
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Não foi possível reenviar o código.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-foreground/60 hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao login
      </button>

      {step === 'email' && (
        <form onSubmit={handleSubmitEmail} className="space-y-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Recuperar acesso</h2>
            <p className="mt-1 text-sm text-foreground/60">
              Informe o e-mail cadastrado e enviaremos um código de verificação de 6 dígitos para
              redefinir sua senha.
            </p>
          </div>

          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
              {info}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="forgot-email">E-mail cadastrado</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/50" />
              <Input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="pl-9"
                autoComplete="email"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Enviar código
          </Button>
        </form>
      )}

      {step === 'code' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Código enviado</h2>
            <p className="mt-1 text-sm text-foreground/60">
              Digite o código de 6 dígitos enviado para <strong>{email}</strong> e defina a nova
              senha.
            </p>
          </div>

          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
              {info}
            </div>
          )}

          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="forgot-code">Código de verificação</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/50" />
                <Input
                  id="forgot-code"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="pl-9 tracking-[0.4em] font-mono"
                  autoComplete="one-time-code"
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar código
            </Button>
            <button
              type="button"
              onClick={handleResend}
              className="w-full text-center text-sm text-foreground/60 hover:text-foreground transition-colors"
              disabled={loading}
            >
              Reenviar código
            </button>
          </form>
        </div>
      )}

      {step === 'new-password' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Definir nova senha</h2>
            <p className="mt-1 text-sm text-foreground/60">
              Escolha uma senha com no mínimo 8 caracteres.
            </p>
          </div>
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
              {info}
            </div>
          )}
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/50" />
                <Input
                  id="new-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar nova senha</Label>
              <div className="relative">
                <Lock
                  className={cn(
                    'absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/50',
                  )}
                />
                <Input
                  id="confirm-password"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pl-9"
                  autoComplete="new-password"
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Redefinir senha
            </Button>
          </form>
        </div>
      )}

      {step === 'done' && (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
          <h2 className="text-2xl font-semibold tracking-tight">Senha redefinida</h2>
          <p className="text-sm text-foreground/60">
            Sua senha foi alterada com sucesso. Faça login com a nova senha.
          </p>
          <Button type="button" className="w-full" onClick={handleDone}>
            Voltar ao login
          </Button>
        </div>
      )}
    </div>
  )
}
