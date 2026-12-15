import useFetch from '../utils/useFetch';
import SafeImage from '../utils/SafeImage';
import { normalizeArticles } from '../../api';
import { formatDate } from '../utils/date';
import './card.css';

/**
 * Noticia principal de la portada.
 *
 * Antes pedía `/last`, un endpoint que ya no existe. Con el API v1 se pide el
 * primer artículo publicado (local + nacional) de la ciudad resuelta por Host.
 */
export default function Card() {
	const { data, error, loading } = useFetch(
		'/articles',
		'GET',
		{ per_page: 1 },
		{ transform: normalizeArticles }
	);

	if (loading) return <p>Cargando…</p>;

	const article = Array.isArray(data) ? data[0] : null;
	if (error || !article || !article.enlace) {
		return <p>No hay artículos publicados todavía.</p>;
	}

	return (
		<a href={`/${article.enlace}`} className="noticia-principal-link">
			<article className="noticia-principal">
				{article.img && (
					<SafeImage
						src={article.img}
						alt={article.titulo}
						width="1200"
						height="675"
						fetchPriority="high"
					/>
				)}
				<div>
					<h1>{article.titulo}</h1>
					<p className="meta">
						{formatDate(article.fecha)} • {article.categoria} • por {article.autor}
					</p>
					{article.descripcion && <p className="des">{article.descripcion}</p>}
				</div>
			</article>
		</a>
	);
}
