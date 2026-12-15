/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import siteConfig from '@site';
import { API_BASE_URL, DETECTED_CITY, getSite, mediaUrl } from '../../api';

/**
 * Identidad global de reserva, leída de site.config.json.
 *
 * El nombre, el título y los colores reales llegan del API (`/api/v1/site`),
 * que resuelve la ciudad por el Host. Este archivo solo se usa mientras esa
 * petición está en vuelo o si falla.
 */
export const configSitio = siteConfig;

function fill(template, nombre) {
	if (!template) return '';
	return String(template).replaceAll('{nombre}', nombre);
}

function buildSite(city) {
	const nombre = (city?.nombre || siteConfig.nombre || '').trim();
	const primary = city?.color_primary || siteConfig.themeColor || '#0284c7';
	const secondary = city?.color_secondary || siteConfig.colorSecundario || '#0ea5e9';

	return {
		...siteConfig,
		ciudad: city,
		ciudadSlug: city?.slug || DETECTED_CITY || '',
		detectedCity: DETECTED_CITY,
		apiBase: API_BASE_URL,
		nombre,
		titulo: fill(siteConfig.tituloPlantilla, nombre) || siteConfig.titulo || nombre,
		descripcion:
			fill(siteConfig.descripcionPlantilla, nombre) ||
			siteConfig.descripcion ||
			'',
		colorPrimary: primary,
		colorSecondary: secondary,
		logo: mediaUrl(city?.logo_url) || '/brand/logo.webp',
		imagenPorDefecto: '/brand/logo.webp',
		imagenCompartir: siteConfig.imagenCompartir || '/brand/logo-og.webp',
		favicon: siteConfig.favicon || '/brand/favicon.webp',
		whatsapp: city?.whatsapp || '',
	};
}

/* ── Utilidades de color ─────────────────────────────────────────────────── */

function hexToRgb(hex) {
	const clean = String(hex || '').trim().replace(/^#/, '');
	const full = clean.length === 3
		? clean.split('').map((c) => c + c).join('')
		: clean;
	if (!/^[0-9a-fA-F]{6}$/.test(full)) {
		return { r: 2, g: 132, b: 199 };
	}
	return {
		r: parseInt(full.slice(0, 2), 16),
		g: parseInt(full.slice(2, 4), 16),
		b: parseInt(full.slice(4, 6), 16),
	};
}

function rgbToHex({ r, g, b }) {
	const part = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
	return `#${part(r)}${part(g)}${part(b)}`;
}

function mix(a, b, amount) {
	const weight = Math.max(0, Math.min(1, amount));
	return {
		r: a.r + (b.r - a.r) * weight,
		g: a.g + (b.g - a.g) * weight,
		b: a.b + (b.b - a.b) * weight,
	};
}

function luminance({ r, g, b }) {
	const channel = (value) => {
		const s = value / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function rgba(rgb, alpha) {
	return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${alpha})`;
}

/**
 * Texto legible sobre un fondo de color.
 *
 * No basta con mirar la luminancia: se comparan los contrastes reales de
 * blanco y casi-negro y se elige el mayor. Así un amarillo claro recibe texto
 * oscuro aunque su luminancia no sea altísima.
 */
function onColor(rgb) {
	const l = luminance(rgb);
	const dark = (l + 0.05) / 0.05;
	const light = 1.05 / (l + 0.05);
	return dark >= light ? '#0b0b0b' : '#ffffff';
}

/** Oscurece un color claro hasta que se lea bien como texto/enlace. */
function readable(rgb) {
	let out = rgb;
	let guard = 0;
	while (luminance(out) > 0.5 && guard < 12) {
		out = mix(out, { r: 0, g: 0, b: 0 }, 0.12);
		guard++;
	}
	return out;
}

function texture(primary, secondary) {
	const spots = [
		[26, 14, 18, 0.14],
		[34, 82, 8, 0.12],
		[30, 44, 52, 0.09],
		[22, 92, 62, 0.12],
		[38, 6, 78, 0.08],
		[18, 66, 88, 0.1],
		[24, 30, 34, 0.06],
		[28, 72, 38, 0.1],
	];
	return spots
		.map(([size, x, y, alpha], index) => {
			const color = index % 2 === 0 ? primary : secondary;
			return `radial-gradient(${size}rem ${size}rem at ${x}% ${y}%, ${rgba(color, alpha)}, transparent 65%)`;
		})
		.join(', ');
}

/**
 * Aplica la paleta de la ciudad sobre las variables de theme.css.
 *
 * Las superficies se mantienen claras y el glass no cambia: solo se tiñe el
 * acento, los bordes, la cabecera y las manchas del fondo. Así la plantilla se
 * ve igual en todas las ciudades, pero con su color.
 */
export function applyTheme(site) {
	if (typeof document === 'undefined') return;

	const primary = hexToRgb(site.colorPrimary);
	const secondary = hexToRgb(site.colorSecondary);
	const white = { r: 255, g: 255, b: 255 };
	const accent = readable(primary);
	const accent2 = readable(secondary);

	const root = document.documentElement.style;
	root.setProperty('--accent', rgbToHex(accent));
	root.setProperty('--accent-2', rgbToHex(accent2));
	root.setProperty('--accent-cool', rgbToHex(mix(primary, white, 0.35)));
	root.setProperty('--ring', rgbToHex(accent));
	root.setProperty('--border', rgba(primary, 0.16));
	root.setProperty('--border-strong', rgba(primary, 0.32));
	root.setProperty('--glass-border', rgba(primary, 0.14));
	root.setProperty('--bg-header', rgba(primary, 0.18));
	root.setProperty('--bg-soft', rgbToHex(mix(primary, white, 0.92)));
	root.setProperty('--bg-deeper', rgbToHex(mix(primary, white, 0.84)));
	root.setProperty('--bg-texture', texture(primary, secondary));
	root.setProperty('--on-accent', onColor(accent));
	root.setProperty('--on-accent-2', onColor(accent2));
}

function setMeta(attribute, key, content) {
	if (typeof document === 'undefined' || content === undefined || content === null) return;
	let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
	if (!element) {
		element = document.createElement('meta');
		element.setAttribute(attribute, key);
		document.head.appendChild(element);
	}
	element.setAttribute('content', String(content));
}

function updateMeta(site) {
	if (typeof document === 'undefined') return;

	// En una ficha de artículo el <title>, la descripción y el Open Graph los
	// controla Content con los datos reales. Aquí solo se tocan en portada:
	// si no, la llegada de la ciudad pisaba el título del artículo.
	const portada =
		typeof window === 'undefined' ||
		window.location.pathname === '/' ||
		window.location.pathname === '/index.html';

	if (portada) {
		document.title = site.titulo;
		setMeta('name', 'description', site.descripcion);
		setMeta('property', 'og:site_name', site.nombre);
		setMeta('property', 'og:title', site.titulo);
		setMeta('property', 'og:description', site.descripcion);
	}

	setMeta('name', 'theme-color', site.colorPrimary);

	const icon = document.querySelector('link[rel="icon"]');
	if (icon) icon.setAttribute('href', site.favicon);
}

const defaultSite = { ...buildSite(null), apiError: '' };
const SiteContext = createContext(defaultSite);

export function SiteProvider({ children }) {
	const [city, setCity] = useState(null);
	const [apiError, setApiError] = useState('');
	const site = useMemo(() => ({ ...buildSite(city), apiError }), [city, apiError]);

	useEffect(() => {
		const controller = new AbortController();

		getSite(controller.signal)
			.then((data) => {
				if (data?.city) {
					setCity(data.city);
					setApiError('');
				}
			})
			.catch((error) => {
				if (error.name !== 'AbortError') {
					console.error(
						`No se pudo cargar la ciudad «${DETECTED_CITY || '—'}» desde ${API_BASE_URL}:`,
						error
					);
					let message = error?.message || 'Error de conexión';
					// Si el navegador bloquea la respuesta (CORS) por la verificación
					// JavaScript de un hosting gratuito, el error solo dice
					// "NetworkError"; añadimos una pista para el diagnóstico.
					const crossOrigin =
						/^https?:\/\//i.test(API_BASE_URL) &&
						typeof window !== 'undefined' &&
						new URL(API_BASE_URL).origin !== window.location.origin;
					if (crossOrigin && error?.name === 'TypeError') {
						message += ' (revisa CORS o la verificación JavaScript del hosting del API)';
					}
					setApiError(message);
				}
			});

		return () => controller.abort();
	}, []);

	useEffect(() => {
		applyTheme(site);
		updateMeta(site);
	}, [site]);

	return (
		<SiteContext.Provider value={site}>
			{apiError && (
				<div className="site-api-error" role="alert">
					<strong>No se pudo conectar con la API.</strong>{' '}
					Ciudad detectada: <code>{DETECTED_CITY || '—'}</code>
					{' · '}API: <code>{API_BASE_URL}</code>
					{' · '}Error: {apiError}
				</div>
			)}
			{children}
		</SiteContext.Provider>
	);
}

export function useSite() {
	return useContext(SiteContext);
}

/** URL absoluta de una ruta del proyecto. Acepta '/brand/x.webp' o 'x.webp'. */
export function urlAbsoluta(ruta) {
	const base = (siteConfig.url || '').replace(/\/+$/, '');
	if (!ruta) return `${base}/brand/logo.webp`;
	if (/^https?:\/\//.test(ruta)) return ruta;
	return `${base}/${String(ruta).replace(/^\/+/, '')}`;
}

/** Título completo de una página: "Artículo | Ciudad". */
export function tituloPagina(titulo, nombre) {
	const marca = nombre || siteConfig.nombre;
	if (!titulo) return marca;
	return `${titulo} | ${marca}`;
}
