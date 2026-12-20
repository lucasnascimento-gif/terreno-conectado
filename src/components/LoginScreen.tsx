import React, { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LogoMark, BRAND_SLOGAN } from '@/components/brand/LogoMark'
import { ForgotPasswordFlow } from '@/components/auth/ForgotPasswordFlow'
import { APP_VERSION } from '@/lib/appVersion'
import { Lock, Mail, Loader2 } from 'lucide-react'

export function LoginScreen() {
  const { login } = useAuth()
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login(email, password)
    } catch (err: any) {
      console.error(err)
      setError('Credenciais inválidas. Verifique seu e-mail e senha.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen login-hero flex items-center justify-center p-4 bg-brand-papel">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-5">
            <LogoMark className="h-16 w-auto" strokeColor="#1C1C1C" dotColor="#B4552D" />
          </div>
          <h1 className="text-2xl font-semibold tracking-[0.3em] uppercase text-brand-grafite">
            Terreno
            <br />
            Conectado
          </h1>
          <p className="text-xs text-brand-grafite-muted mt-2 tracking-wide font-medium">
            {BRAND_SLOGAN}
          </p>
        </div>

        <Card className="border-brand-line bg-brand-surface shadow-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold text-brand-grafite">
              Acessar Sistema
            </CardTitle>
            <CardDescription className="text-brand-grafite-muted">
              Entre com suas credenciais corporativas para gerenciar a carteira de terrenos.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {mode === 'login' ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="p-3 text-sm text-green-800 bg-green-50 border border-green-200 rounded-lg">
                    {success}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-brand-grafite font-medium text-xs">
                    E-mail corporativo
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-brand-grafite-muted" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="seu.email@empresa.com.br"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 bg-white/90 border-brand-line text-brand-grafite placeholder:text-brand-grafite-muted/60 focus-visible:ring-brand-terracota"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-brand-grafite font-medium text-xs">
                    Senha de acesso
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-brand-grafite-muted" />
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9 bg-white/90 border-brand-line text-brand-grafite placeholder:text-brand-grafite-muted/60 focus-visible:ring-brand-terracota"
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-[#1C1C1C] hover:bg-neutral-800 text-white font-semibold transition-all shadow-xs"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-terracota" />
                      Entrando no sistema...
                    </>
                  ) : (
                    'Entrar no Painel'
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    setSuccess(null)
                    setMode('forgot')
                  }}
                  className="w-full text-center text-sm text-brand-grafite-muted hover:text-brand-terracota transition-colors"
                >
                  Esqueci minha senha
                </button>
              </form>
            ) : (
              <ForgotPasswordFlow
                initialEmail={email}
                onBack={() => {
                  setMode('login')
                  setError(null)
                }}
                onResetDone={() =>
                  setSuccess('Senha redefinida com sucesso! Faça login com a nova senha.')
                }
              />
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-center gap-2 mt-6 text-xs text-brand-grafite-muted/80">
          <span>
            &copy; {new Date().getFullYear()} Terreno Conectado. Todos os direitos reservados.
          </span>
        </div>
        {/* Versão do build visível ANTES do login — diagnóstico rápido de build desatualizado */}
        <p className="text-center text-[11px] font-semibold text-brand-terracota/90 mt-1 tracking-wide select-none">
          {APP_VERSION}
        </p>
      </div>
    </div>
  )
}
