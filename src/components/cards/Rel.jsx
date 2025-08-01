import useFetch from '../utils/useFetch';

export default function Rel({ limit = 10, enlace = null }) {
	const endpoint = enlace ? `art/rel/${enlace}` : 'arts';
	const { data, error, loading } = useFetch(endpoint);
	if (loading) return <p>Cargando...</p>;
    const related = data
        .filter(k => k.enlace !== enlace) // Evita mostrar el mismo artículo
        .slice(0, limit);
	function gen() {
		return (<div className="suggest">
			<div className="related-cards">
				{related.map(k => {
					return (
						<div key={k.enlace} className="relatedCard">
							<a href={`/${k.enlace}`} className="card-link">
								<h4>{k.titulo}</h4>
								<p>{k.descripcion}</p>
							</a>
						</div>
					);
				})}
			</div>
		</div>)
	}
	return (
		<>
			{data.length > 1 ? gen() : <span></span>}
		</>
	);
}
