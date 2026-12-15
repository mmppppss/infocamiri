import useFetch from '../utils/useFetch';
import SafeImage from '../utils/SafeImage';
import { mediaUrl } from '../../api';
import './css/ad.css';

/**
 * Anuncio publicitario para el sitio público.
 *
 * Usa `GET /api/v1/ads/random?location=…` (la ciudad la resuelve el Host).
 * Si no hay ningún anuncio activo en esa ubicación, el API responde `null` y
 * aquí no se renderiza nada: el hueco se queda limpio.
 *
 * La prioridad decide el formato (la elige el anunciante en el panel):
 *   1 → imagen grande + título y descripción
 *   2 → solo la imagen
 *   3 → cinta de texto
 */
export default function Ad({ ubicacion, className = '' }) {
	const { data, loading } = useFetch(
		'/ads/random',
		'GET',
		{ location: ubicacion },
		{ retries: 0 }
	);

	if (loading) return null;

	// Sin anuncio en esta ubicación, o un objeto vacío.
	if (!data || !data.id) return null;

	const prioridad = Number(data.prioridad) || 2;
	const enlace = data.enlace || '#';
	const imagen = mediaUrl(data.imagen);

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
						<SafeImage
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
