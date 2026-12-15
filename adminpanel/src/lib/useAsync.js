import { useEffect, useState } from 'preact/hooks'

/**
 * Carga datos con cancelación y una función `reload` para refrescar.
 * `load` recibe la señal de aborto y debe devolver una promesa.
 */
export function useAsync(load, deps = []) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState({ data: null, error: null, loading: true })

  useEffect(() => {
    const controller = new AbortController()
    setState((prev) => ({ ...prev, loading: true, error: null }))

    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, error: null, loading: false })
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        setState({ data: null, error, loading: false })
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  return {
    ...state,
    reload: () => setVersion((value) => value + 1),
  }
}
