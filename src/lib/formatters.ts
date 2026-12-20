// Formatadores em pt-BR e utilitários de cálculo imobiliário

// Formata a previsão de entrega do empreendimento em pt-BR.
// Aceita "AAAA-MM" (campo <input type="month">), "AAAA-MM-DD" e textos livres já
// legíveis ("Dezembro/2027", "dez/2027"...), que passam intactos.
export function formatDeliveryDate(value?: string | null): string {
  if (!value?.trim()) return ''
  const v = value.trim()
  const monthOnly = /^(\d{4})-(\d{1,2})$/.exec(v)
  if (monthOnly) {
    const year = parseInt(monthOnly[1], 10)
    const month = parseInt(monthOnly[2], 10)
    if (month >= 1 && month <= 12) {
      return `${new Intl.DateTimeFormat('pt-BR', { month: 'short' })
        .format(new Date(year, month - 1, 1))
        .replace('.', '')}/${year}`
    }
  }
  const fullDate = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v)
  if (fullDate) {
    const year = parseInt(fullDate[1], 10)
    const month = parseInt(fullDate[2], 10)
    const day = parseInt(fullDate[3], 10)
    const d = new Date(year, month - 1, day)
    if (!isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
        .format(d)
        .replace(/(\s?de)?\s?de\s?/, ' ')
        .replace('.', '')
    }
  }
  return v
}

export function formatCurrency(value?: number | null): string {
  if (value === undefined || value === null || isNaN(value)) {
    return '—'
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value)
}

export function formatCurrencyCompact(value?: number | null): string {
  if (value === undefined || value === null || isNaN(value) || value === 0) {
    return '—'
  }
  if (value >= 1_000_000_000) {
    return `R$ ${(value / 1_000_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi`
  }
  if (value >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  }
  if (value >= 1_000) {
    return `R$ ${(value / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
  }
  return formatCurrency(value)
}

export function formatArea(sqm?: number | null): string {
  if (sqm === undefined || sqm === null || isNaN(sqm)) {
    return '—'
  }
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(sqm)} m²`
}

export function formatAreaCompact(sqm?: number | null): string {
  if (sqm === undefined || sqm === null || isNaN(sqm) || sqm === 0) {
    return '—'
  }
  if (sqm >= 10_000) {
    const ha = sqm / 10_000
    return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(sqm)} m² (${ha.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ha)`
  }
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(sqm)} m²`
}

export function formatDateBr(dateString?: string | null): string {
  if (!dateString) return '—'
  // se já vier dd/mm/aaaa
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateString)) {
    return dateString
  }
  // Data sem hora (aaaa-mm-dd): monta direto, sem fuso. Com new Date(), ela seria
  // lida como meia-noite UTC e apareceria um dia antes no horário de Brasília.
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString)
  if (ymd) return `${ymd[3]}/${ymd[2]}/${ymd[1]}`
  try {
    const d = new Date(dateString)
    if (isNaN(d.getTime())) return dateString
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d)
  } catch {
    return dateString
  }
}

export function formatDateTimeBr(dateString?: string | null): string {
  if (!dateString) return '—'
  try {
    const d = new Date(dateString)
    if (isNaN(d.getTime())) return dateString
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)
  } catch {
    return dateString
  }
}

// Cálculo do valor do m² = valor total ÷ área total
export function calculateSqmPrice(totalPrice?: number, totalArea?: number): number | undefined {
  if (!totalPrice || !totalArea || totalArea <= 0 || totalPrice <= 0) {
    return undefined
  }
  return Math.round((totalPrice / totalArea) * 100) / 100
}

// Cálculo do valor estimado de referência = preço médio regional × área total
export function calculateReferencePrice(
  regionalSqmPrice?: number,
  totalArea?: number,
): number | undefined {
  if (!regionalSqmPrice || !totalArea || regionalSqmPrice <= 0 || totalArea <= 0) {
    return undefined
  }
  return Math.round(regionalSqmPrice * totalArea)
}

// Helper seguro para converter JSON em array
export function safeJsonParse<T>(val: unknown, fallback: T): T {
  if (!val) return fallback
  if (typeof val === 'object') return val as T
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T
    } catch {
      return fallback
    }
  }
  return fallback
}
