import { useSite } from '../utils/site';

/**
 * Pie de página.
 *
 * Antes tenía un `<a href="https://mpps.qzz.io"> </a>` vacío: un enlace
 * invisible sin destino, que los buscadores leen como enlace roto. Y pedía dos
 * imágenes externas a creativecommons.org en cada carga de página.
 *
 * El enlace a la empresa que desarrolló el sitio vuelve, pero con texto real
 * y visible: es un crédito, y un crédito que no se lee no cumple.
 */
export default function Footer() {
	const site = useSite();
	const anio = new Date().getFullYear();

	const github = site.redes?.github;

	// Empresa que desarrolló el sitio. Va fuera de site.config.json a
	// propósito: no es identidad del sitio ni red social del autor, es un
	// crédito técnico que no debería cambiarse al reconfigurar el portal.
	const developers = 'Soft Project';
	const developersUrl = 'https://softproject.qzz.io/';

	return (
		<footer className="footer">
			<span>© {anio} </span>
			{github ? (
				<a href={github} rel="noopener noreferrer">{site.nombre}</a>
			) : (
				<span>{site.nombre}</span>
			)}
			<span>· contenido bajo </span>
			<a
				href="https://creativecommons.org/licenses/by/4.0/"
				rel="noopener noreferrer"
			>
				CC BY 4.0
			</a>
			<span className="footer-credit">
				· desarrollado por{' '}
				<a href={developersUrl} rel="noopener noreferrer">
					{developers}
				</a>
			</span>
		</footer>
	);
}