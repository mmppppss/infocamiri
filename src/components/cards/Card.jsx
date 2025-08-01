import useFetch from "../utils/useFetch";
import './card.css'
export default function Card() {
	const { data, error, loading } = useFetch('last')
	console.log(data)
	if (loading) return <p>Cargando...</p>;

	return (

		<a href={`/${data.enlace}`} className="noticia-principal-link">
			<article className="noticia-principal">
				<h1>{data.titulo}</h1>
				<p className="meta">
					{data.fecha} • {data.categoria} • por {data.author}
				</p>
				<p className="des">{data.descripcion}</p>
			</article>
		</a>
	);
}
