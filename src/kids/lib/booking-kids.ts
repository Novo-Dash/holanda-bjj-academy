import { useSyncExternalStore } from 'react'
import { sendBooking, sendLead, type BookingData } from '@/nd/webhook'
import { track, trackBooked, trackLead } from './track'
import { loadKidsPrograms, programFor, type KidsProgram } from './programs'
import { afterPaint } from './motion'
import { quickCheck } from '../data/kids'

/**
 * O estado do formulário da Kids (PRD §11), UM só para a página inteira.
 *
 * O mesmo formulário aparece em dois lugares: em linha, no primeiro terço da
 * página (seção IV), e na folha inferior que os botões abaixo dela abrem. Os
 * dois leem e escrevem aqui, então nada é preenchido duas vezes, e quem começa
 * a digitar no inline e abre a folha encontra o que já digitou.
 *
 * As afirmações marcadas no Quick-check também moram aqui: elas viajam no lead
 * como `notes`.
 */

type Step = 1 | 2 | 3
type ProgramsState = 'idle' | 'loading' | 'ready' | 'error'
type Errors = Partial<Record<'name' | 'phone' | 'age' | 'day' | 'time', string>>

type BookingState = {
  step: Step
  name: string
  phone: string
  age: number | null
  /** A turma escolhida no passo 2. Nulo = a de kimono da idade. */
  calendarId: string | null
  day: string | null
  time: string | null
  honey: string
  errors: Errors
  booked: boolean
  programsState: ProgramsState
  programs: KidsProgram[]
  notes: string[]
  /** A mãe tocou na lista? Até lá as marcas são do preenchimento automático
      (a animação), e NÃO vão no lead. */
  notesTouched: boolean
  variant: string
}

let state: BookingState = {
  step: 1,
  name: '',
  phone: '',
  age: null,
  calendarId: null,
  day: null,
  time: null,
  honey: '',
  errors: {},
  booked: false,
  programsState: 'idle',
  programs: [],
  notes: [],
  notesTouched: false,
  variant: 'a',
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function setBooking(patch: Partial<BookingState>) {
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

/** Formata enquanto digita: (508) 361-7778. */
export function formatPhone(raw: string) {
  const d = raw
    .replace(/\D/g, '')
    .replace(/^1(?=\d{10})/, '')
    .slice(0, 10)
  if (d.length < 4) return d
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}

/* Primeiro toque no formulário: dispara o evento uma vez só. */
let started = false
export function markStarted() {
  if (started) return
  started = true
  afterPaint(() => track('form_start'))
  void prefetchPrograms()
}

export function prefetchPrograms() {
  if (state.programsState === 'loading' || state.programsState === 'ready') return
  setBooking({ programsState: 'loading' })
  return loadKidsPrograms()
    .then((programs) => setBooking({ programs, programsState: 'ready' }))
    .catch(() => setBooking({ programsState: 'error' }))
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

export function currentProgram() {
  if (!state.age) return null
  const chosen = state.calendarId && state.programs.find((p) => p.calendarId === state.calendarId)
  return chosen || programFor(state.programs, state.age)
}

/**
 * Cada pessoa conta UM lead (webhooks, Pixel, CAPI, GA4 e Ads). `leadSent`
 * cobre o voltar e reenviar na mesma tela; o telefone guardado na aba cobre
 * recarregar e passar de /kids para /kids/b ou /kids/c.
 */
let leadSent = false
function alreadySent() {
  if (leadSent) return true
  leadSent = true
  try {
    const digits = state.phone.replace(/\D/g, '')
    if (sessionStorage.getItem('hk_sent') === digits) return true
    sessionStorage.setItem('hk_sent', digits)
  } catch {
    /* sem storage, vale só a trava da tela: melhor um lead a mais que um a menos */
  }
  return false
}

/** Origem no CRM quando a visita não traz clique pago (o kit troca por Meta
    ou Google quando traz). */
const SOURCE = 'Landing Page - Kids'

/**
 * EM DESENVOLVIMENTO NADA É ENVIADO: um teste local criaria lead de verdade
 * no CRM da academia. O payload vai para o console. `?send=1` envia de
 * verdade (avisar o Adryan para apagar o contato de teste no GHL).
 */
const live = () => !import.meta.env.DEV || new URLSearchParams(window.location.search).has('send')

function bookingData(program: KidsProgram | null): BookingData {
  return {
    fullName: state.name,
    childName: '',
    email: '',
    phone: state.phone,
    calendarId: program?.calendarId ?? '',
    date: state.day ?? '',
    time: state.time ?? '',
    preferredAudience: 'kids',
  }
}

const user = () => ({ name: state.name, email: '', phone: state.phone })

export function submitStep1(errors: { name: string; phone: string; age: string }) {
  const e: Errors = {}
  if (state.name.trim().length < 2) e.name = errors.name
  if (state.phone.replace(/\D/g, '').length !== 10) e.phone = errors.phone
  if (!state.age) e.age = errors.age
  if (Object.keys(e).length) {
    setBooking({ errors: e })
    return false
  }

  /* Robô: campo-armadilha preenchido. Ele "passa", para não aprender a
     contornar, e nada é enviado (nem aqui nem no agendamento). Envio rápido
     não é sinal de robô: o celular preenche nome e telefone sozinho. */
  const bot = state.honey !== ''

  setBooking({ errors: {}, step: 2 })
  void prefetchPrograms()

  if (bot || alreadySent()) return true

  const program = currentProgram()
  afterPaint(() => {
    /* O que a Kids acrescenta ao lead padrão do kit: a idade (é ela que
       escolhe a turma), as afirmações marcadas no Quick-check e a variante
       da headline. */
    const extra = {
      child_age: String(state.age),
      interest: 'kids',
      notes: notesText(),
      headline_variant: state.variant,
    }
    if (live()) sendLead(bookingData(program), program?.raw ?? null, SOURCE, extra)
    else console.info('lead kids (DEV, não enviado):', bookingData(program), extra)
    trackLead(user(), { child_age: state.age ?? undefined })
  })
  return true
}

export function submitStep2(errors: { day: string; time: string }) {
  const program = currentProgram()
  if (!program) return
  const e: Errors = {}
  if (!state.day) e.day = errors.day
  else if (!state.time) e.time = errors.time
  if (Object.keys(e).length) {
    setBooking({ errors: e })
    return
  }
  setBooking({ errors: {}, step: 3, booked: true })
  if (state.honey !== '') return
  afterPaint(() => {
    if (live()) sendBooking(bookingData(program), program.raw, SOURCE)
    else console.info('agendamento kids (DEV, não enviado):', bookingData(program), program.name)
    trackBooked(user(), { child_age: state.age ?? undefined, program: program.name })
  })
}

/** Sem horário (API fora ou turma cheia): conclui como lead, a academia liga. */
export function finishWithoutDay() {
  setBooking({ errors: {}, step: 3, booked: false })
}
