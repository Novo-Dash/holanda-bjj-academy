import { useEffect, useMemo, useState, type RefObject } from 'react'
import { useBooking } from '@/nd'
import { ACADEMY, RESERVE_HOURS, SOURCE, type Prize } from '@/pages/black-friday/data/campaign'
import { audienceOf, claimExtra } from '@/pages/black-friday/lib/lead'
import type { Reservation } from '@/pages/black-friday/lib/reservation'
import PrizeShow from './PrizeShow'

interface Props {
  prize: Prize
  reservation: Reservation
  headingRef: RefObject<HTMLHeadingElement | null>
}

function useCountdown(deadline: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const total = Math.max(0, Math.floor((deadline - now) / 1000))
  const pad = (n: number) => String(n).padStart(2, '0')
  const parts = [
    { v: pad(Math.floor(total / 3600)), u: 'Hours' },
    { v: pad(Math.floor((total % 3600) / 60)), u: 'Min' },
    { v: pad(total % 60), u: 'Sec' },
  ]
  return { parts, expired: total === 0 }
}

const ARROW = 'M5 12h14M13 6l6 6-6 6'

// A gift voucher torn from the same red paper as the box, joined by a perforated
// edge to the claim. "Claim my gift" opens the official kit's booking (unchanged):
// step 1 takes the contact and sends the lead with the gift (one Lead), then the
// class, day and time, so the visitor leaves with a class on the calendar.
export default function Reveal({ prize, reservation, headingRef }: Props) {
  const clock = useCountdown(reservation.expiresAt)
  const leadExtra = useMemo(() => claimExtra(reservation, prize), [reservation, prize])
  const { open } = useBooking()
  const claim = () =>
    open({
      source: SOURCE,
      audience: audienceOf(reservation.who),
      leadExtra,
      copy: {
        formTitle: 'Claim your gift',
        formText: 'To receive your gift, fill out the form below. Next, you’ll pick the day of your first class.',
        submit: 'Claim my gift',
      },
    })

  return (
    <div className="step reveal">
      <div className="voucher">
        <span className="voucher-ribbon" aria-hidden="true" />
        <svg className="voucher-bow" viewBox="0 0 120 80" aria-hidden="true">
          <defs>
            <linearGradient id="vbS" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" />
              <stop offset="1" stopColor="#d6cfc3" />
            </linearGradient>
          </defs>
          <path d="M55 44 L44 76 L52 72 L58 78 Z M65 44 L76 76 L68 72 L62 78 Z" fill="#e9e3da" />
          <path d="M60 40 C48 14, 12 6, 8 26 C4 44, 40 52, 60 40 Z" fill="url(#vbS)" />
          <path d="M60 40 C72 14, 108 6, 112 26 C116 44, 80 52, 60 40 Z" fill="url(#vbS)" />
          <rect x="51" y="31" width="18" height="18" rx="6" fill="#fff" />
        </svg>

        <p className="voucher-for">{prize.pickedFor}</p>
        <h3 className={`voucher-title${prize.show?.length ? ' sr-only' : ''}`} ref={headingRef} tabIndex={-1}>
          {prize.title}
        </h3>
        <p className="voucher-detail">{prize.detail}</p>
        {prize.show?.length ? <PrizeShow perks={prize.show} /> : null}

        <div className={`voucher-timer${clock.expired ? ' is-expired' : ''}`}>
          <p className="voucher-timer-label">
            {clock.expired ? 'Reservation expired' : 'Reserved for you for'}
          </p>
          <div className="voucher-clock" role="timer">
            {clock.parts.map((p, i) => (
              <span key={p.u} className="voucher-unit">
                {i > 0 && (
                  <span className="voucher-colon" aria-hidden="true">
                    :
                  </span>
                )}
                <span className="voucher-cell">
                  <b>{p.v}</b>
                  <small>{p.u}</small>
                </span>
              </span>
            ))}
          </div>
        </div>
        <p className="voucher-next">
          Fill out the form to receive your gift
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={ARROW} />
          </svg>
        </p>
        <p className="voucher-stamp">Black Friday ’26 · {ACADEMY.short}</p>
      </div>

      <div className="claim">
        <p className="claim-title">Claim your gift</p>
        <p className="claim-lead">
          To receive your gift, fill out the form below. Next, you’ll pick the day of your first class.
        </p>
        <button className="btn claim-btn" type="button" onClick={claim} disabled={clock.expired}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3.5" y="9" width="17" height="11" rx="1" />
            <path d="M2.5 9h19M12 9v11M12 9c-2-4-6-4-6-1.5S12 9 12 9zM12 9c2-4 6-4 6-1.5S12 9 12 9z" />
          </svg>
          Claim my gift
        </button>
        <p className="claim-fine">
          One gift per mobile number. Reserved for {RESERVE_HOURS} hours from the moment you opened it; the
          clock doesn’t restart.
        </p>
      </div>
    </div>
  )
}
