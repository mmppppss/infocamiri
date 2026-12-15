import { useSite } from '../utils/site';
import SafeImage from '../utils/SafeImage';
import './css/menu.css';

/**
 * Cabecera con el menú hamburguesa, el logo y el nombre de la ciudad.
 *
 * El logo y el nombre ya no son estáticos: salen de la ciudad resuelta por
 * Host (`logo_url` y `nombre`). Si la ciudad no ha definido logo, se usa el
 * global de /brand/.
 */
export default function Menu({ togglePanel }) {
	const site = useSite();
	const ciudadVisible = site.ciudad?.nombre || site.detectedCity || '—';
	const ciudadSlug = site.ciudadSlug || site.detectedCity || '';
	const detalle = site.apiError
		? `Ciudad detectada: ${ciudadSlug || '—'} · API: ${site.apiBase} · ${site.apiError}`
		: `Ciudad: ${ciudadVisible}${ciudadSlug ? ` (${ciudadSlug})` : ''}`;

	return (
		<header className="menu">
			<button
				type="button"
				className="showPanel"
				onClick={togglePanel}
				aria-label="Abrir menú de navegación"
			>
				<span className="more">
					<span className="bar" />
					<span className="bar" />
					<span className="bar" />
				</span>
			</button>

			<div className="logo-container">
				<a href="/" aria-label={`${site.nombre} · ir al inicio`}>
					<SafeImage
						src={site.logo}
						alt=""
						width="60"
						height="60"
						className="logo-image"
						fallback={
							<img
								src="/brand/logo.webp"
								alt=""
								width="60"
								height="60"
								className="logo-image"
							/>
						}
					/>
				</a>
				<a href="/">
					<h1 className="logo-title">{site.nombre}</h1>
				</a>
			</div>

			<span
				className={`city-indicator${site.apiError ? ' is-error' : ''}`}
				data-city={ciudadSlug}
				title={detalle}
				aria-label={detalle}
			>
				<span className="city-indicator-label">Ciudad </span>
				{ciudadVisible}
			</span>
		</header>
	);
}
