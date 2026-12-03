import { useEffect, useRef, useState } from 'react'

// load(signal)을 key가 바뀔 때마다 실행한다. loading은 key 비교로 계산한다.
export function useAsync(load, key) {
  const [state, setState] = useState({ key: null, data: null, error: null })
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    const controller = new AbortController()
    loadRef.current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, data, error: null })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key, data: null, error })
      })
    return () => controller.abort()
  }, [key])

  const ready = state.key === key
  return {
    data: ready ? state.data : null,
    error: ready ? state.error : null,
    loading: !ready,
  }
}
