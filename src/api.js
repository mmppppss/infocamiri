import siteConfig from '@site';

/**
 * Cliente del API v1 del sitio público.
 *
 * La URL base sale de `.env` (VITE_API_BASE) para poder apuntar a otro sitio,
 * por ejemplo https://notired.alwaysdata.net/api/v1/. Cuando el API está en otro
 * dominio el Host de la petición ya no es el subdominio de la ciudad, así que
 * enviamos `?ciudad=` deducido del subdominio actual (o VITE_DEFAULT_CITY si
 * no hay subdominio, como en localhost). Se usa query en lugar de una cabecera
 * personalizada para que los GET sean peticiones CORS simples.
 */

const trimSlash = (value) => String(value || '').replace(/\/+$/, '');

export const API_BASE_URL = trimSlash(import.meta.env.VITE_API_BASE || '/api/v1');
export const MEDIA_BASE_URL = trimSlash(import.meta.env.VITE_MEDIA_BASE || '/media');
const API_BASE = API_BASE_URL;
const MEDIA_BASE = MEDIA_BASE_URL;

function siteBaseHost() {
	try {
		return new URL(siteConfig?.url || '').hostname.toLowerCase().replace(/^www\./, '');
	} catch {
		return '';
	}
}

function detectCitySlug() {
	const fallback = String(import.meta.env.VITE_DEFAULT_CITY || '').trim().toLowerCase();
	if (typeof window === 'undefined') return fallback;

	const host = String(window.location.hostname || '').toLowerCase().replace(/^www\./, '');
	if (!host) return fallback;

	if (host === 'localhost' || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host === '[::1]') {
		return fallback;
	}

	if (host.endsWith('.localhost')) {
		const sub = host.slice(0, -'.localhost'.length);
		if (sub && !sub.includes('.')) return sub;
		return fallback;
	}

	const baseDomain = String(import.meta.env.VITE_BASE_DOMAIN || siteBaseHost())
		.trim()
		.toLowerCase()
		.replace(/^www\./, '');
	const labels = host.split('.');
	const baseLabels = baseDomain ? baseDomain.split('.') : [];

	if (baseDomain && host === baseDomain) return fallback;
	if (baseDomain && host.endsWith(`.${baseDomain}`)) {
		const sub = host.slice(0, -(baseDomain.length + 1));
		if (sub && !sub.includes('.')) return sub;
	}

	// Si el dominio público no coincide con VITE_BASE_DOMAIN pero hay un
	// subdominio claro (camiri.otro-dominio.com), lo enviamos igualmente. El
	// API valida que exista.
	if (labels.length > Math.max(baseLabels.length, 2)) {
		return labels[0];
	}

	return fallback;
}

export const DETECTED_CITY = detectCitySlug();
const CITY_SLUG = DETECTED_CITY;

if (typeof document !== 'undefined') {
	document.documentElement.dataset.city = CITY_SLUG;
}
if (typeof console !== 'undefined') {
	console.info(
		`[NotiRed] API: ${API_BASE} · Ciudad detectada: ${CITY_SLUG || '(según Host)'}`
	);
}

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
	const params = { ...(query || {}) };
	if (CITY_SLUG) params.ciudad = CITY_SLUG;
	const url = `${API_BASE}${path}${buildQuery(params)}`;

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

	// Algunos hostings gratuitos (InfinityFree/iFastNet) interceptan las
	// peticiones con una página HTML de verificación JavaScript (`aes.js` +
	// cookie `__test`). Nunca llega al PHP y no trae cabeceras CORS ni JSON.
	const challengeHtml = /aes\.js|requires Javascript/i.test(text);

	if (!response.ok) {
		const error = new Error(
			challengeHtml
				? 'El hosting del API devolvió su verificación JavaScript (aes.js) en lugar de JSON. No permite peticiones desde otro dominio.'
				: json?.error?.message || response.statusText || `HTTP ${response.status}`
		);
		error.status = response.status;
		error.code = challengeHtml ? 'HOST_CHALLENGE' : json?.error?.code || null;
		error.details = json?.error?.details || null;
		throw error;
	}

	if (challengeHtml) {
		const error = new Error(
			'El hosting del API devolvió su verificación JavaScript (aes.js) en lugar de JSON. No permite peticiones desde otro dominio.'
		);
		error.code = 'HOST_CHALLENGE';
		throw error;
	}

	if (json === null && text.trim() !== '') {
		const error = new Error('El API devolvió una respuesta que no es JSON.');
		error.code = 'INVALID_RESPONSE';
		throw error;
	}

	return json;
}

/**
 * Convierte la ruta que guarda el API (`media/ciudad/foto.webp`) en una URL
 * utilizable por el navegador. Respeta URLs absolutas y los recursos propios
 * del sitio (`/brand/…`); las rutas de medios usan VITE_MEDIA_BASE para
 * funcionar aunque el API y los medios vivan en otro dominio.
 */
export function mediaUrl(path) {
	if (!path) return '';
	const raw = String(path).trim();
	if (raw === '') return '';
	if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:')) return raw;

	if (raw.startsWith('/')) {
		if (raw.startsWith('/media/')) {
			return `${MEDIA_BASE}/${raw.slice('/media/'.length)}`;
		}
		return raw;
	}

	return `${MEDIA_BASE}/${raw.replace(/^media\//, '')}`;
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
