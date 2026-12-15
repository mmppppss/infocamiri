import useFetch from '../utils/useFetch';
import SafeImage from '../utils/SafeImage';
import { normalizeArticles } from '../../api';
import './card.css';

/**
 * Artículos relacionados.
 *
 * El API v1 no tiene un endpoint dedicado de relacionados: se piden los
 * últimos de la misma categoría (o los últimos de la ciudad en la portada) y
 * se excluye el artículo actual. El mark-up y los estilos no cambian.
 */
export default function Rel({ limit = 10, enlace = null, categoria = '' }) {
	const params = { per_page: limit + (enlace ? 1 : 0) };
	if (categoria) params.categoria = categoria;

	const { data, error, loading } = useFetch(
		'/articles',
		'GET',
		params,
		{ transform: normalizeArticles }
	);

	if (loading) return <p>Cargando…</p>;
	if (error || !Array.isArray(data) || data.length === 0) return null;

	const relacionados = data
		.filter((k) => k.enlace !== enlace)
		.slice(0, limit);

	if (relacionados.length === 0) return null;

	return (
		<div className="suggest">
			<div className="related-cards">
				{relacionados.map((k) => (
					<div key={k.enlace} className="relatedCard">
						<a href={`/${k.enlace}`} className="card-link">
							{k.img ? (
								<SafeImage
									src={k.img}
									alt={k.titulo}
									loading="lazy"
									width="400"
									height="225"
								/>
							) : null}
							<div>
								<h4>{k.titulo}</h4>
								<p>
									{(k.descripcion || '').slice(0, 80)}
									{(k.descripcion || '').length > 80 ? '…' : ''}
								</p>
							</div>
						</a>
					</div>
				))}
			</div>
		</div>
	);
}
