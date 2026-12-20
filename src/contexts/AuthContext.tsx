import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase'
import { fromDbRow } from '@/lib/dbValues'
import { isPasswordRecoveryActive } from '@/services/passwordResetService'
import type { User, UserRole } from '@/types/crm'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  role: UserRole
  isPartner: boolean
  canEdit: boolean
  canViewSensitiveDocs: boolean
  /** Verdadeiro somente para o acesso mãe (Administrador principal da instalação) */
  isMaster: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType)

const INACTIVE_MSG = 'Este usuário está desativado. Procure o administrador principal (acesso mãe).'

/** Perfil do usuário logado (tabela public.users). */
async function loadProfile(session: Session): Promise<User | null> {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle()
  if (error || !data) return null
  return fromDbRow<User>('users', data as Record<string, unknown>)
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const currentId = useRef<string | null>(null)

  const applySession = useCallback(async (session: Session | null) => {
    if (!session || isPasswordRecoveryActive()) {
      currentId.current = null
      setUser(null)
      return
    }
    const profile = await loadProfile(session)
    // Usuário desativado (ou sem perfil) não mantém sessão aberta
    if (!profile || profile.is_active === false) {
      currentId.current = null
      setUser(null)
      await supabase.auth.signOut()
      return
    }
    currentId.current = profile.id
    setUser(profile)
  }, [])

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      await applySession(data.session)
      if (active) setIsLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' && session && session.user.id === currentId.current) return
      // Fora do callback para não travar o cliente de autenticação
      setTimeout(() => {
        if (active) applySession(session)
      }, 0)
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [applySession])

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error || !data.session) {
      throw new Error('E-mail ou senha inválidos.')
    }
    const profile = await loadProfile(data.session)
    if (!profile || profile.is_active === false) {
      await supabase.auth.signOut()
      throw new Error(INACTIVE_MSG)
    }
    currentId.current = profile.id
    setUser(profile)
  }

  const logout = () => {
    currentId.current = null
    setUser(null)
    supabase.auth.signOut()
  }

  // Sem perfil definido = menor privilégio (o banco também restringe).
  const role: UserRole = user?.role || 'consulta'
  const isPartner = role === 'parceiro'
  const canEdit = role === 'admin' || role === 'gestor' || role === 'colaborador'
  const canViewSensitiveDocs = role === 'admin' || role === 'gestor'
  const isMaster = Boolean(user?.is_master)

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        role,
        isPartner,
        canEdit,
        canViewSensitiveDocs,
        isMaster,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
