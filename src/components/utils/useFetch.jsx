import { useState, useEffect, useCallback, useRef } from 'react';
import { apiRequest } from '../../api';

/**
 * Hook de fetch del API v1 con cancelación, reintento y deduplicación.
 *
 * - `endpoint` es una ruta relativa a /api/v1 (`/articles`, `/site`…).
 * - `params` se envía como query en GET; en el resto de métodos, como cuerpo.
 * - `options.transform` normaliza la respuesta antes de guardarla.
 *
 * Solo se reintentan errores de red y 5xx: reintentar un 404 o un 422 no
 * arregla nada y retrasa el mensaje de error.
 */
export default function useFetch(endpoint, method = 'GET', params = null, options = {}) {
	const { retries = 1, enabled = true, transform = null } = options;

	const [data, setData] = useState(null);
	const [meta, setMeta] = useState(null);
	const [error, setError] = useState(null);
	const [loading, setLoading] = useState(enabled);

	// Serializa params para compararlo por valor y no por referencia: un objeto
	// literal en el render no debe relanzar la petición en bucle.
	const paramsKey = params ? JSON.stringify(params) : '';
	const controllerRef = useRef(null);

	const doFetch = useCallback(async (signal) => {
		const parsedParams = paramsKey ? JSON.parse(paramsKey) : null;
		const isGet = method.toUpperCase() === 'GET';

		const json = await apiRequest(endpoint, {
			method,
			signal,
			query: isGet ? parsedParams : null,
			body: isGet ? null : parsedParams,
		});

		const raw = json && typeof json === 'object' && 'data' in json ? json.data : json;
		return {
			data: transform ? transform(raw) : raw,
			meta: json?.meta ?? null,
		};
	}, [endpoint, method, paramsKey, transform]);

	useEffect(() => {
		if (!enabled) {
			setLoading(false);
			return;
		}

		controllerRef.current?.abort();
		const controller = new AbortController();
		controllerRef.current = controller;

		let cancelado = false;

		const run = async () => {
			setLoading(true);
			setError(null);

			for (let attempt = 0; attempt <= retries; attempt++) {
				try {
					const result = await doFetch(controller.signal);
					if (!cancelado) {
						setData(result.data);
						setMeta(result.meta);
					}
					break;
				} catch (err) {
					if (err.name === 'AbortError' || cancelado) return;

					const retriable = !err.status || err.status >= 500 || err.status === 429;
					if (attempt === retries || !retriable) {
						setData(null);
						setMeta(null);
						setError(err);
						break;
					}

					// backoff corto antes de reintentar
					await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
				}
			}

			if (!cancelado) setLoading(false);
		};

		run();

		return () => {
			cancelado = true;
			controller.abort();
		};
	}, [endpoint, method, paramsKey, retries, enabled, doFetch]);

	return { data, meta, error, loading };
}
