/**
 * Cliente del API v1 del sitio público.
 *
 * Todas las llamadas van a `/api/v1` en el mismo origen: la ciudad la resuelve
 * el servidor por el Host (subdominio), así que aquí no se configura ninguna
 * URL ni ciudad. En desarrollo, Vite proxya `/api` y `/media`.
 */

const API_BASE = '/api/v1';

function buildQuery(query) {
	if (!query) return '';
	const params = new URLSearchParams();
	Object.entries(query).forEach(([key, value]) => {
		if (value === undefined || value === null || value === '') return;
		params.set(key, String(value));
	});
	const serialized = params.toString();
	return serialized ? `?${serialized}` : '';
}

export async function apiRequest(path, { method = 'GET', query = null, body = null, signal } = {}) {
	const url = `${API_BASE}${path}${method.toUpperCase() === 'GET' ? buildQuery(query) : ''}`;

	const options = {
		method,
		signal,
		headers: { Accept: 'application/json' },
	};

	if (body !== null && method.toUpperCase() !== 'GET') {
		options.headers['Content-Type'] = 'application/json';
		options.body = JSON.stringify(body);
	}

	const response = await fetch(url, options);
	const text = await response.text();
	let json = null;
	try {
		json = text ? JSON.parse(text) : null;
	} catch {
		json = null;
	}

	if (!response.ok) {
		const error = new Error(
			json?.error?.message || response.statusText || `HTTP ${response.status}`
		);
		error.status = response.status;
		error.code = json?.error?.code || null;
		error.details = json?.error?.details || null;
		throw error;
	}

	return json;
}

/**
 * Convierte la ruta que guarda el panel (`media/ciudad/foto.webp`) en una URL
 * utilizable por el navegador. Respeta URLs absolutas y rutas ya absolutas.
 */
export function mediaUrl(path) {
	if (!path) return '';
	const raw = String(path).trim();
	if (raw === '') return '';
	if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:')) return raw;
	return `/${raw.replace(/^\/+/, '')}`;
}

function normalizeArticle(item) {
	if (!item) return item;
	return {
		...item,
		categoria: item.categoria?.nombre || '',
		categoriaSlug: item.categoria?.slug || '',
		ciudad: item.ciudad?.nombre || '',
		autor: item.autor || '',
		fecha: item.published_at || item.created_at || null,
		img: mediaUrl(item.img),
	};
}

export function normalizeArticles(items) {
	return Array.isArray(items) ? items.map(normalizeArticle) : [];
}

export function normalizeArticleDetail(item) {
	return item ? normalizeArticle(item) : null;
}

export async function getSite(signal) {
	const json = await apiRequest('/site', { signal });
	return json?.data || null;
}

export async function getArticles(params = {}, signal) {
	const json = await apiRequest('/articles', { query: params, signal });
	return {
		items: normalizeArticles(json?.data),
		meta: json?.meta || null,
	};
}

export async function getArticle(slug, signal) {
	const json = await apiRequest(`/articles/${encodeURIComponent(slug)}`, { signal });
	return normalizeArticleDetail(json?.data || null);
}

export async function getCategories(signal) {
	const json = await apiRequest('/categories', { signal });
	return Array.isArray(json?.data) ? json.data : [];
}

export async function getRandomAd(location, signal) {
	const json = await apiRequest('/ads/random', { query: { location }, signal });
	return json?.data || null;
}

export async function getAds(location, signal) {
	const json = await apiRequest('/ads', { query: { location }, signal });
	return Array.isArray(json?.data) ? json.data : [];
}

export async function getComments(slug, signal) {
	const json = await apiRequest(`/articles/${encodeURIComponent(slug)}/comments`, { signal });
	return Array.isArray(json?.data) ? json.data : [];
}

export async function postComment(slug, payload) {
	const json = await apiRequest(`/articles/${encodeURIComponent(slug)}/comments`, {
		method: 'POST',
		body: payload,
	});
	return json?.data || null;
}
