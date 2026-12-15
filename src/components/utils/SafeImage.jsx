import { useEffect, useState } from 'react';

/**
 * Imagen con recuperación ante una URL rota.
 *
 * Si `src` no carga (por ejemplo, un artículo guardado con una ruta inválida),
 * el componente desaparece en lugar de dejar el icono de imagen rota y el
 * hueco reservado. Al cambiar de `src` se reintenta.
 */
export default function SafeImage({ src, alt = '', fallback = null, onError, ...props }) {
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		setFailed(false);
	}, [src]);

	if (!src || failed) return fallback;

	return (
		<img
			src={src}
			alt={alt}
			{...props}
			onError={(event) => {
				setFailed(true);
				if (onError) onError(event);
			}}
		/>
	);
}
