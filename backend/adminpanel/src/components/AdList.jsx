import { useEffect, useState } from "react";
import './AdList.css';
const api = import.meta.env.VITE_APP_API_URL;
export default function AdList({setToRender}) {
	const [ads, setAds] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	useEffect(() => {
		fetch(`${api}/ad`)
			.then((res) => res.json())
			.then((data) => {
				setAds(data);
				setLoading(false);
			})
			.catch((err) => {
				console.error(err);
				setError("No se pudieron cargar los anuncios.");
				setLoading(false);
			});
	}, []);

	const handleDelete = async (id) => {
		if (!confirm("¿Seguro que quieres eliminar este anuncio?")) return;
		try {
			const res = await fetch(`${api}/ad/delete/${id}`, {
				method: "POST",
			});
			const json = await res.json();
			if (json.status === "success") {
				setAds((prev) => prev.filter((ad) => ad.id !== id));
			} else {
				alert("Error al eliminar");
			}
		} catch (e) {
			console.error(e);
			alert("Error en el servidor");
		}
	};

	const handleEdit = (ad) => {
		// Aquí puedes navegar a otro componente o mostrar un modal
		
	};

	if (loading) return <p>Cargando anuncios...</p>;
	if (error) return <p>{error}</p>;

	return (
		<div className="ad-list">
			<h2>Anuncios</h2>
			<button
				onClick={() => setToRender(3)}
				className="bg-blue-500 text-white px-3 py-1 rounded"
			>
				Crear Anuncio
			</button>
			{ads.length === 0 ? (
				<p>No hay anuncios.</p>
			) : (
				<ul>
					{ads.map((ad) => (
						<li key={ad.id} className="ad-item">
							<img src={`/${ad.imagen}`} alt={ad.titulo} className="ad-thumb" />
							<div className="ad-info">
								<h3>{ad.titulo}</h3>
								<p>{ad.descripcion}</p>
								<p><strong>Ubicación:</strong> {ad.ubicacion}</p>
								<p><strong>Prioridad:</strong> {ad.prioridad}</p>
								<div className="ad-actions">
									<button onClick={() => handleEdit(ad)}>Editar</button>
									<button onClick={() => handleDelete(ad.id)}>Eliminar</button>
								</div>
							</div>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
