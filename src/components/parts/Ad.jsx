import useFetch from '../utils/useFetch';
import './css/ad.css';

/**
 * Anuncio publicitario para el sitio público.
 *
 * El backend y el panel de anuncios ya existían, pero el sitio no los pintaba
 * en ninguna parte: estaba el endpoint `/ad/random/:ubicacion` sin ninguna
 * llamada desde el frontend. Este componente es el que lo usa.
 *
 * Props:
 *   ubicacion → 'header' | 'footer' | 'inline'
 *   className → clases extra para el contenedor
 *
 * 'sidebar' y 'popup' se retiraron: la barra lateral se comía el panel y la
 * ventana emergente no la pintaba ningún componente. El backend sigue
 * admitiéndolas para los anuncios antiguos, que se quedan en la BD sin
 * mostrarse.
 *
 * Si no hay ningún anuncio activo en esa ubicación, el backend responde
 * `null` y aquí no se renderiza nada: el hueco se queda limpio en lugar de
 * dejar un marco vacío.
 *
 * La prioridad decide el formato (la elige el anunciante en el panel):
 *   1 → imagen grande + título y descripción
 *   2 → solo la imagen
 *   3 → cinta de texto
 */
export default function Ad({ ubicacion, className = '' }) {
	const { data, loading } = useFetch(
		`ad/random/${encodeURIComponent(ubicacion)}`,
		'GET',
		null,
		{ retries: 0 }
	);

	if (loading) return null;

	// Sin anuncio en esta ubicación, o un objeto vacío.
	if (!data || !data.id) return null;

	const prioridad = Number(data.prioridad) || 2;
	const enlace = data.enlace || '#';

	// El panel guarda las rutas con barra inicial ("media/x.webp"); el sitio
	// las sirve desde la raíz, así que hay que quitársela para no obtener
	// "//media/x.webp".
	const imagen = data.imagen ? `/${String(data.imagen).replace(/^\/+/, '')}` : null;

	const clases = ['ad', `ad-prio-${prioridad}`, className].filter(Boolean).join(' ');

	return (
		<a
			className={clases}
			href={enlace}
			target="_blank"
			rel="noopener noreferrer sponsored"
		>
			<span className="ad-label">Publicidad</span>

			{prioridad === 3 ? (
				<div className="ad-banner">
					<span className="ad-title">{data.titulo}</span>
					{data.descripcion && <span className="ad-desc">{data.descripcion}</span>}
				</div>
			) : (
				<>
					{imagen && (
						<img
							className="ad-img"
							src={imagen}
							alt={data.titulo || ''}
							loading="lazy"
						/>
					)}

					{prioridad === 1 && (
						<div className="ad-info">
							<span className="ad-title">{data.titulo}</span>
							{data.descripcion && <span className="ad-desc">{data.descripcion}</span>}
						</div>
					)}
				</>
			)}
		</a>
	);
}