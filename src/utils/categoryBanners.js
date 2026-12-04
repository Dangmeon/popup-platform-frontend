const categories = [
  ['ENT', '엔터테인먼트'],
  ['FOOD', '푸드'],
  ['CHAR', '캐릭터'],
  ['FASHION', '패션'],
  ['LIVING', '리빙'],
  ['SPORTS', '스포츠'],
]

// 업로드된 포스터(/uploads/이름.확장자) -> 같은 이름의 배너(/uploads/banner-이름-h|v.webp)
const UPLOADED_POSTER = /(\/uploads\/)(?!banner-)([A-Za-z0-9_-]+)\.(?:webp|jpe?g|png|gif)(?:\?.*)?$/i

export function toBannerImage(posterUrl, orientation = 'h') {
  if (!posterUrl || typeof posterUrl !== 'string') return ''
  const suffix = orientation === 'v' ? 'v' : 'h'
  if (!UPLOADED_POSTER.test(posterUrl)) return posterUrl
  return posterUrl.replace(UPLOADED_POSTER, `$1banner-$2-${suffix}.webp`)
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