import { fbTrack, gaTrack } from '@/nd/tracking'

/**
 * Tracking da Kids, sobre o KIT PADRÃO da Novo Dash (src/nd), o mesmo que a
 * `/` usa desde o merge de 10/10. As tags (Pixel, GA4, Ads, Clarity) carregam
 * no bloco `nd:tracking` do kids/index.html; aqui só os eventos.
 *
 * Lead e agendamento são disparados pelo próprio formulário do kit (o modal),
 * como na `/`. Aqui ficam os eventos próprios da página, com `page: 'kids'` e
 * a variante da headline.
 */

type Params = Record<string, unknown>
let context: Params = {}

export function setTrackContext(params: Params) {
  context = { ...context, ...params }
}

/** Evento próprio da página (clique, toque, FAQ, VSL): só GA4. */
export function track(event: string, params: Params = {}) {
  gaTrack(event, { ...context, ...params })
}

export function trackView() {
  fbTrack('ViewContent', { content_name: 'Kids Program', ...context })
  gaTrack('view_content', { content_name: 'Kids Program', ...context })
}
