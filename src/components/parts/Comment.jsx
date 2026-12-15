import { useEffect, useState } from 'react';
import { getComments } from '../../api';
import { formatDate } from '../utils/date';
import CommentForm from './CommentForm';
import './css/comment.css';

/**
 * Sección de comentarios de un artículo.
 *
 * El API v1 expone `GET /articles/{slug}/comments` y
 * `POST /articles/{slug}/comments`. Los comentarios se autoaprueban por ahora,
 * así que al enviar uno se inserta en la lista local sin recargar la página.
 */
export default function Comment({ slug, limit = 10 }) {
	const [comentarios, setComentarios] = useState([]);
	const [cargando, setCargando] = useState(true);
	const [error, setError] = useState(false);

	useEffect(() => {
		if (!slug) {
			setCargando(false);
			return;
		}

		const controller = new AbortController();

		getComments(slug, controller.signal)
			.then((data) => {
				setComentarios(Array.isArray(data) ? data : []);
				setError(false);
			})
			.catch((err) => {
				if (err.name !== 'AbortError') setError(true);
			})
			.finally(() => {
				if (!controller.signal.aborted) setCargando(false);
			});

		return () => controller.abort();
	}, [slug]);

	const agregarComentario = (nuevo) => {
		if (!nuevo) return;
		setComentarios((prev) => [nuevo, ...prev]);
	};

	if (cargando) return <p>Cargando comentarios…</p>;

	return (
		<section className="comments">
			<h2>Comentarios</h2>

			{!error && comentarios.length === 0 && (
				<p className="comments-empty">
					Aún no hay comentarios. Sé el primero en participar.
				</p>
			)}

			{comentarios.length > 0 && (
				<div className="comments-cards">
					{comentarios.slice(0, limit).map((comment) => (
						<article key={comment.id} className="comment-card">
							<header className="comment-card-header">
								<h3>{comment.autor_nombre || 'Anónimo'}</h3>
								{comment.created_at && (
									<time className="comment-date" dateTime={comment.created_at}>
										{formatDate(comment.created_at)}
									</time>
								)}
							</header>

							<p className="comment-card-content">{comment.contenido}</p>
						</article>
					))}
				</div>
			)}

			<CommentForm slug={slug} onCreated={agregarComentario} />
		</section>
	);
}
