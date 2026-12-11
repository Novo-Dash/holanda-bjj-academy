import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BookingProvider } from '@/nd'
import BlackFridayPage from './BlackFridayPage'

/* Entry of /black-friday (black-friday/index.html). The gift is claimed in the
   kit's booking modal (useBooking().open), so the page sits in a
   BookingProvider, which also captures the first-touch UTMs and click ids.
   The tags themselves come from the nd:tracking block in the HTML head. */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BookingProvider>
      <BlackFridayPage />
    </BookingProvider>
  </StrictMode>
)
