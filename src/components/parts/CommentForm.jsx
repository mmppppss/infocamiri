import { useState } from 'react';
import { postComment } from '../../api';

/**
 * Formulario de comentarios.
 *
 * Envía `autor_nombre` y `contenido` a `POST /articles/{slug}/comments`.
 * El comentario se publica al instante (autoaprobado) y se añade al estado
 * local del padre, sin recargar la página ni perder el scroll.
 */
export default function CommentForm({ slug, onCreated }) {
	const [nombre, setNombre] = useState('');
	const [comentario, setComentario] = useState('');
	const [enviando, setEnviando] = useState(false);
	const [error, setError] = useState(null);
	const [aviso, setAviso] = useState(null);

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!comentario.trim() || enviando) return;

		setEnviando(true);
		setError(null);
		setAviso(null);

		try {
			const data = await postComment(slug, {
				autor_nombre: nombre.trim() || 'Anónimo',
				contenido: comentario.trim(),
			});

			setComentario('');
			setNombre('');
			setAviso('Comentario publicado');

			if (onCreated) onCreated(data);
		} catch (err) {
			setError(err.message || 'No se pudo enviar el comentario');
		} finally {
			setEnviando(false);
		}
	};

	return (
		<section className="comments-form-section">
			<header className="comments-form-header">
				<h3>Deja un comentario</h3>
				<p>Tu opinión es importante</p>
			</header>

			<form className="comment-form" onSubmit={handleSubmit}>
				<div className="comment-row">
					<label htmlFor="comment-name">Nombre</label>
					<input
						id="comment-name"
						type="text"
						maxLength={50}
						className="comment-name"
						placeholder="Anónimo"
						value={nombre}
						onChange={(e) => setNombre(e.target.value)}
					/>
				</div>

				<div className="comment-row">
					<label htmlFor="comment-content">Comentario</label>
					<textarea
						id="comment-content"
						className="comment-input"
						placeholder="Escribe tu comentario..."
						value={comentario}
						onChange={(e) => setComentario(e.target.value)}
						required
					/>
				</div>

				{error && <p className="comment-error">{error}</p>}
				{aviso && <p className="comment-aviso">{aviso}</p>}

				<div className="comment-actions">
					<span className="comment-hint">Sé respetuoso y aporta al debate</span>
					<button type="submit" className="comment-submit" disabled={enviando}>
						{enviando ? 'Enviando…' : 'Publicar comentario'}
					</button>
				</div>
			</form>
		</section>
	);
}
