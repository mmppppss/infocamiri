import "./Ads.css"; // Incluye los estilos abajo o en Tailwind
import useFetch from './utils/useFetch'
export default function Ad() {
	const { data, error, loading } = useFetch("ad/random")
	if (loading) return
	const content = (
		<a href={data.enlace} className={`ad ad-container ad-prio-${data.prioridad}`} target="_blank" rel="noopener noreferrer">
			<span className="ad-label">PUBLICIDAD</span>
			<div>
				{data.prioridad === 1 && (
					<div className="ad-big">
						{data.imagen && <img src={`/${data.imagen}`} alt={data.titulo} />}
						<div className="ad-info">
							<h2 className="ad-title">{data.titulo}</h2>
							<p className="ad-desc">{data.descripcion}</p>
						</div>
					</div>
				)}

				{data.prioridad === 2 && (
					<div className="ad-image">
						{data.imagen && <img src={`/${data.imagen}`} alt={data.titulo} />}
					</div>
				)}

				{data.prioridad === 3 && (
					<div className="ad-banner">
						<p className="ad-title">{data.titulo} </p>
						<p className="ad-desc">{data.descripcion}</p>
					</div>
				)}
			</div>
		</a>
	);

	return content;
}
