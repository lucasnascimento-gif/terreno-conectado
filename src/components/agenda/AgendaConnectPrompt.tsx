// Aviso da agenda: a integração com o Google Agenda está desativada nesta versão.
import { CalendarOff } from 'lucide-react'

export function AgendaConnectPrompt(_props: { onConnected?: () => void }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 max-w-xl mx-auto text-center">
      <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto mb-4">
        <CalendarOff className="w-7 h-7 text-slate-500" />
      </div>
      <h3 className="text-base font-bold text-slate-900">Google Agenda indisponível</h3>
      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
        A integração com o Google Agenda está desativada nesta versão do sistema. As tarefas do CRM
        continuam funcionando normalmente.
      </p>
    </div>
  )
}
