import { useEffect, useRef, useState } from 'react'

// load(signal)을 key가 바뀔 때마다 실행한다. loading은 key 비교로 계산한다.
export function useAsync(load, key, dataScope = key) {
  const [state, setState] = useState({ key: null, dataScope: null, data: null, error: null })
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    const controller = new AbortController()
    async function loadData() {
      try {
        const data = await loadRef.current(controller.signal)
        if (!controller.signal.aborted) setState({ key, dataScope, data, error: null })
      } catch (error) {
        if (!controller.signal.aborted) {
          setState((previous) => ({
            key,
            dataScope,
            data: previous.dataScope === dataScope ? previous.data : null,
            error,
          }))
        }
      }
    }
    loadData()
    return () => controller.abort()
  }, [key, dataScope])

  const sameScope = state.dataScope === dataScope
  const ready = sameScope && state.key === key
  const data = sameScope ? state.data : null
  return {
    data,
    error: ready ? state.error : null,
    loading: !ready && data === null,
    refreshing: !ready && data !== null,
  }
}
