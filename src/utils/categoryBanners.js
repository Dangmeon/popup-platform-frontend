const categories = [
  ['ENT', '엔터테인먼트'],
  ['FOOD', '푸드'],
  ['CHAR', '캐릭터'],
  ['FASHION', '패션'],
  ['LIVING', '리빙'],
  ['SPORTS', '스포츠'],
]

const SEED_POSTER = /(\/uploads\/)(ent|char|fashion|food|living|sports)-(\d{2})\.webp(?:\?.*)?$/i

export function toBannerImage(posterUrl, orientation = 'h') {
  if (!posterUrl || typeof posterUrl !== 'string') return ''
  const suffix = orientation === 'v' ? 'v' : 'h'
  if (!SEED_POSTER.test(posterUrl)) return posterUrl
  return posterUrl.replace(SEED_POSTER, `$1banner-$2-$3-${suffix}.webp`)
}

export function toVerticalBannerImage(posterUrl) {
  return toBannerImage(posterUrl, 'v')
}

export function selectCategoryBanners(popups, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)

  const eligible = (Array.isArray(popups) ? popups : []).filter(
    (p) =>
      p.image &&
      p.startDate &&
      p.endDate &&
      p.endDate >= today &&
      !['CANCELLED', 'PAUSED'].includes(p.opStatus)
  )

  return categories.flatMap(([category, label]) => {
    const candidates = eligible.filter(
      (p) => String(p.category).toUpperCase() === category
    )
    candidates.sort((a, b) => {
      const aFuture = a.startDate > today
      const bFuture = b.startDate > today
      return (
        Number(aFuture) - Number(bFuture) ||
        a.startDate.localeCompare(b.startDate) ||
        Number(a.id) - Number(b.id)
      )
    })

    if (!candidates.length) return []

    const chosen = candidates[0]
    return [
      {
        ...chosen,
        bannerCategory: label,
        bannerImage: toBannerImage(chosen.image, 'h'),
        verticalBannerImage: toBannerImage(chosen.image, 'v'),
      },
    ]
  })
}