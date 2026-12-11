import type { Audience } from '@/nd/types'
import { RESERVE_HOURS, type Prize, type Who } from '@/pages/black-friday/data/campaign'
import type { Reservation } from '@/pages/black-friday/lib/reservation'

// Campaign skin over the official kit: the claim is the kit's step 1 (BookingForm, unchanged).
// Step 1 sends Webhook 1 (GHL + the n8n copy) with these campaign fields and fires a single Lead;
// step 2 books the class. Nothing here posts on its own.

/** Classes offered on the claim: the official kit separates adults and kids (D1: all classes of that audience). */
export const audienceOf = (who: Who): Audience | null => (who === 'me' ? 'adults' : who === 'kid' ? 'kids' : null)

/** Webhook 1 extra fields: the same campaign data the old claim form sent. */
export function claimExtra(reservation: Reservation, prize: Prize): Record<string, unknown> {
  const ref = new URLSearchParams(window.location.search).get('ref')
  return {
    campaign: 'black-friday-2026',
    tags: ['black-friday-2026', prize.tag],
    bf_prize: prize.title,
    bf_prize_tag: prize.tag,
    bf_who: reservation.who,
    bf_answer: reservation.answer,
    bf_reserved_hours: RESERVE_HOURS,
    bf_reserved_until: new Date(reservation.expiresAt).toISOString(),
    ...(ref ? { ref } : {}),
  }
}
