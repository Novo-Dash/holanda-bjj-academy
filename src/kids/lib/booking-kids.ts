import { useSyncExternalStore } from 'react'
import { quickCheck } from '../data/kids'

/**
 * O que a Kids acrescenta ao formulário do KIT PADRÃO (src/nd/Booking.tsx).
 *
 * O formulário é o modal do kit, sem alteração (KidsApp abre com `open()`).
 * Aqui mora só o estado da página que viaja no lead: as afirmações marcadas no
 * Quick-check (`notes`) e a variante da headline.
 */

type KidsState = {
  notes: string[]
  /** A mãe tocou na lista? Até lá as marcas são do preenchimento automático
      (a animação), e NÃO vão no lead. */
  notesTouched: boolean
  variant: string
}

let state: KidsState = { notes: [], notesTouched: false, variant: 'a' }

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function setBooking(patch: Partial<KidsState>) {
  state = { ...state, ...patch }
  emit()
}

export function useBooking() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => state
  )
}

export function toggleNote(id: string) {
  const notes = state.notes.includes(id) ? state.notes.filter((n) => n !== id) : [...state.notes, id]
  setBooking({ notes, notesTouched: true })
}

/** O preenchimento automático da lista (animação). Só enquanto a mãe não
    mexeu nela: depois do primeiro toque, a lista é dela. */
export function autoFillNotes(count: number) {
  if (state.notesTouched) return
  const ids = quickCheck.items.slice(0, count).map((i) => i.id)
  if (ids.length !== state.notes.length) setBooking({ notes: ids })
}

function notesText() {
  /* Marcas que vieram só da animação não são resposta da mãe. */
  if (!state.notesTouched) return ''
  return quickCheck.items
    .filter((i) => state.notes.includes(i.id))
    .map((i) => i.text)
    .join(' | ')
}

/** Origem no CRM quando a visita não traz clique pago (o kit troca por Meta
    ou Google quando traz). */
export const SOURCE = 'Landing Page - Kids'

/** Os campos da Kids no Webhook 1 do kit (`leadExtra`), lidos na hora do clique. */
export function kidsExtra(): Record<string, unknown> {
  return { interest: 'kids', notes: notesText(), headline_variant: state.variant }
}
