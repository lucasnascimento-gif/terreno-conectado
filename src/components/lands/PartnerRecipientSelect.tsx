import React, { useMemo, useRef, useState, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { Search, X, MailX } from 'lucide-react'
import type { PartnerRecord } from '@/types/crm'

export interface PartnerEmailOption {
  /** id do parceiro (garante anti-duplicidade mesmo com e-mails repetidos) */
  partnerId: string
  /** nome exibido: empresa/parceiro */
  label: string
  /** e-mail de envio */
  email: string
  /** identificação opcional do contato (ex: "Fulano – Diretor de Expansão") */
  contactLabel?: string
}

interface PartnerRecipientSelectProps {
  partners: PartnerRecord[]
  selected: PartnerEmailOption[]
  onChange: (next: PartnerEmailOption[]) => void
  placeholder?: string
  emptyMessage?: string
  /** desabilita interação (ex.: durante o envio) */
  disabled?: boolean
  /** altura do campo principal (Para maior, CC/CCO menores) */
  size?: 'default' | 'sm'
  id?: string
}

const normalize = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const cleanContactEmail = (raw: string): string =>
  (raw || '')
    .trim()
    .replace(/^.*<\s*/i, '')
    .replace(/\s*>.*$/i, '')
    .trim()
    .toLowerCase()

/** Extrai as opções de e-mail de envio a partir dos parceiros cadastrados. */
export const buildPartnerEmailOptions = (partners: PartnerRecord[]): PartnerEmailOption[] => {
  const parseContacts = (data: PartnerRecord['contacts_data']) => {
    if (Array.isArray(data)) return data
    if (typeof data === 'string') {
      try {
        const parsed = JSON.parse(data)
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    }
    return []
  }

  const options: PartnerEmailOption[] = []
  partners.forEach((p) => {
    const mainEmail = (p.email || '').trim()
    if (mainEmail) {
      options.push({
        partnerId: p.id,
        label: p.name || 'Parceiro',
        email: mainEmail,
      })
    }
    parseContacts(p.contacts_data).forEach((c, idx) => {
      const email = cleanContactEmail(c?.email || '')
      if (email) {
        options.push({
          partnerId: p.id,
          label: p.name || 'Parceiro',
          email,
          contactLabel: c.name || c.role || (idx >= 0 ? `Contato ${idx + 1}` : undefined),
        })
      }
    })
  })
  return options
}

export const PartnerRecipientSelect: React.FC<PartnerRecipientSelectProps> = ({
  partners,
  selected,
  onChange,
  placeholder = 'Buscar parceiro por nome ou e-mail...',
  emptyMessage = 'Nenhum parceiro cadastrado com e-mail.',
  disabled = false,
  size = 'default',
  id,
}) => {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const options = useMemo(() => buildPartnerEmailOptions(partners), [partners])

  const selectedIds = useMemo(() => new Set(selected.map((s) => s.partnerId)), [selected])
  const selectedEmails = useMemo(() => new Set(selected.map((s) => s.email)), [selected])

  const queryTouched = query.trim().length > 0

  // FILTRO REESCRITO (v0.0.92) — à prova de falhas e SEM useMemo em cadeia:
  // a lista exibida é calculada DIRETAMENTE do estado `query` a cada render.
  // Casa SOMENTE o INÍCIO do NOME do parceiro, sem acentos e sem diferenciar
  // maiúsculas: letra no meio do nome ou do e-mail NÃO conta como correspondência.
  // (Motivo do rewrite: relato de "b" continuava mostrando Aviv/Avos apesar do
  // filtro prefixo; a cadeia de useMemo anterior era a única parte não trivial
  // do caminho de render e foi eliminada por completo.)
  const normQuery = normalize(query)
  const selectable = (() => {
    const filtered = normQuery
      ? options.filter((o) => normalize(o.label).startsWith(normQuery))
      : options
    return filtered.map((o) => ({
      ...o,
      disabled: selectedIds.has(o.partnerId) || selectedEmails.has(o.email),
    }))
  })()

  const anyMatch = selectable.length > 0
  const noResults = queryTouched && !anyMatch

  useEffect(() => {
    setHighlighted(0)
  }, [query])

  // Fecha a lista ao clicar fora
  useEffect(() => {
    if (!open) return
    const onDocMouseDown = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocMouseDown)
    return () => document.removeEventListener('mousedown', onDocMouseDown)
  }, [open])

  const addOption = (opt: PartnerEmailOption) => {
    if (disabled) return
    if (selectedIds.has(opt.partnerId) || selectedEmails.has(opt.email)) return
    onChange([...selected, opt])
    setQuery('')
    setOpen(false)
    inputRef.current?.focus()
  }

  const removeOption = (opt: PartnerEmailOption) => {
    if (disabled) return
    onChange(selected.filter((s) => s.partnerId !== opt.partnerId || s.email !== opt.email))
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setHighlighted((h) => Math.min(h + 1, Math.max(selectable.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlighted((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      // Só entra pelo Enter o item destacado QUE ESTEJA selecionável da lista — nunca texto livre
      const target = selectable[highlighted]
      if (target && !target.disabled) {
        addOption(target)
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'Backspace' && !query && selected.length > 0) {
      removeOption(selected[selected.length - 1])
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <div
        className={cn(
          'flex flex-wrap items-center gap-1.5 rounded-md border bg-transparent px-2 py-1.5 text-sm shadow-sm transition-colors',
          'border-input focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-0',
          disabled && 'opacity-60 cursor-not-allowed',
        )}
        onClick={() => {
          if (!disabled) {
            setOpen(true)
            inputRef.current?.focus()
          }
        }}
      >
        {selected.map((opt) => (
          <Badge
            key={`${opt.partnerId}:${opt.email}`}
            variant="secondary"
            className="bg-brand-papel text-brand-grafite border border-brand-line pr-1 pl-2 py-0.5 text-xs gap-1 max-w-[260px]"
          >
            <span className="truncate">
              {opt.label}
              {opt.contactLabel ? ` · ${opt.contactLabel}` : ''}
            </span>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation()
                removeOption(opt)
              }}
              className="text-brand-terracota hover:text-brand-terracota/80 rounded p-0.5"
              aria-label={`Remover ${opt.label}`}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
        <Input
          id={id}
          ref={inputRef}
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={selected.length === 0 ? placeholder : ''}
          className={cn(
            'flex-1 min-w-[140px] border-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 px-1 h-7',
            size === 'sm' && 'text-xs h-6',
          )}
        />
      </div>

      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover text-popover-foreground shadow-md overflow-hidden">
          <div className="max-h-52 overflow-y-auto">
            {noResults ? (
              <div className="flex items-center gap-2 px-3 py-4 text-xs text-muted-foreground">
                <MailX className="h-4 w-4 shrink-0 text-brand-terracota" />
                <span>Nenhum parceiro encontrado para "{query.trim()}".</span>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5 px-2.5 pt-2 pb-1 text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
                  <Search className="h-3 w-3" />
                  <span>Parceiros cadastrados</span>
                </div>
                {selectable.map((opt, idx) => (
                  <button
                    key={`${opt.partnerId}:${opt.email}`}
                    type="button"
                    disabled={opt.disabled}
                    onMouseEnter={() => setHighlighted(idx)}
                    onClick={() => addOption(opt)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs',
                      idx === highlighted && !opt.disabled && 'bg-accent',
                      opt.disabled && 'opacity-40 cursor-not-allowed',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block font-medium text-foreground truncate">
                        {opt.label}
                      </span>
                      <span className="block text-muted-foreground truncate">
                        {opt.email}
                        {opt.contactLabel ? ` · ${opt.contactLabel}` : ''}
                      </span>
                    </span>
                    {opt.disabled && (
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        Selecionado
                      </span>
                    )}
                  </button>
                ))}
              </>
            )}
          </div>
          {!queryTouched && options.length === 0 && (
            <div className="px-3 py-3 text-xs text-muted-foreground border-t">{emptyMessage}</div>
          )}
          <div className="px-2.5 py-1.5 border-t bg-muted/40 text-[10px] text-muted-foreground">
            Envio permitido somente para parceiros cadastrados.
          </div>
        </div>
      )}
    </div>
  )
}
