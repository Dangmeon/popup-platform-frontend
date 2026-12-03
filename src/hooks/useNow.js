import { useEffect, useState } from 'react'

// 현재 시각(ms)을 주기적으로 갱신해 돌려준다. 렌더 중에 Date.now()를 직접 부르지 않기 위한 훅.
// enabled가 false면 갱신하지 않는다. 탭으로 돌아왔을 때도 바로 갱신한다.
export function useNow(interval = 1000, enabled = true) {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (!enabled) return
    const tick = () => setNow(Date.now())
    const timer = setInterval(tick, interval)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [interval, enabled])

  return now
}