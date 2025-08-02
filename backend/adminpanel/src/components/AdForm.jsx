import { useState } from 'react';
import './AdForm.css';
import Upload from './Upload';
import ImageGallery from './ImageGallery';
const api = import.meta.env.VITE_APP_API_URL;
export default function AdForm() {
	const [titulo, setTitulo] = useState('');
	const [imagen, setImagen] = useState('');
	const [enlace, setEnlace] = useState('');
	const [ubicacion, setUbicacion] = useState('');
	const [descripcion, setDescripcion] = useState('');
	const [prioridad, setPrioridad] = useState(2);
	const [msg, setMsg] = useState('');

	const handleSubmit = async (e) => {
		e.preventDefault();
		setMsg("Guardando...");

		try {
			const response = await fetch(`${api}/ad/create`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				credentials: 'include', body: JSON.stringify({
					titulo,
					imagen,
					enlace,
					ubicacion,
					descripcion,
					prioridad
				}),
			});

			const result = await response.json();
			if (response.ok) {
				setMsg("Anuncio guardado correctamente.");
				setTitulo('');
				setImagen('');
				setEnlace('');
				setUbicacion('');
				setDescripcion('');
			} else {
				setMsg("Error al guardar: " + result.message);
			}
		} catch (err) {
			console.error(err);
			setMsg("Error al conectar con el servidor");
		}
	};

	return (
		<form className='ad-form' onSubmit={handleSubmit} style={{ maxWidth: '500px', margin: 'auto' }}>
			<h2>Crear anuncio</h2>

			<input type="text" placeholder="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
			<input type="text" placeholder="Imagen (URL)" value={imagen} onChange={(e) => setImagen(e.target.value)} />
			<input type="text" placeholder="Enlace (opcional)" value={enlace} onChange={(e) => setEnlace(e.target.value)} />
			<input type="text" placeholder="Ubicación" value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} />
			<textarea placeholder="Descripción" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
			<label>
				Prioridad:
				<select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} required>
					<option value="1">Alta (Grande)</option>
					<option value="2">Media (Imagen)</option>
					<option value="3">Baja (Cinta)</option>
				</select>
			</label>
			<button type="submit">Guardar anuncio</button>
			<Upload></Upload>
			<ImageGallery></ImageGallery>
			{msg && <p>{msg}</p>}
		</form>
	);
}
