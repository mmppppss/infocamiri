import React, { useState, useEffect } from 'react';

const api = import.meta.env.VITE_APP_API_URL;
export default function ImageGallery() {
	const [images, setImages] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	const [isOpen, setIsOpen] = useState(false);
	const [ended, setEnded] = useState(false);

	useEffect(() => {
		setLoading(true);
		fetch(`${api}/imgs`)
			.then(res => {
				if (!res.ok) throw new Error('Error cargando imágenes');
				return res.json();
			})
			.then(data => {
				setImages(Object.values(data));
				setLoading(false);
				setEnded(true);
			})
			.catch(err => {
				setError(err.message);
				setLoading(false);
			});
	}, [isOpen]);

	return (
		<>
			<button
				onClick={() => setIsOpen(true)}
				className="btn-open-modal"
			>
				Ver imágenes
			</button>

			{isOpen && ended && (
				<div className="modal-backdrop" onClick={() => setIsOpen(false)}>
					<div className="modal-content" onClick={e => e.stopPropagation()}>
						<button className="modal-close" onClick={() => setIsOpen(false)}>
							&times;
						</button>
						<h2>Imágenes Subidas</h2>

						{loading && <p>Cargando...</p>}
						{error && <p style={{ color: 'red' }}>{error}</p>}

						<div className="image-list">
							{images.length === 0 && !loading && <p>No hay imágenes</p>}
							{images.map(img => (
								<div key={img.nombre} className="image-item">
									<img
										src={`../${img.url}`}
										alt={img.nombre}
										loading="lazy"
										style={{ maxWidth: '120px', maxHeight: '80px', objectFit: 'cover', borderRadius: '6px' }}
									/>
									<p className="image-name">{img.nombre}</p>
								</div>
							))}
						</div>
					</div>
				</div>
			)}

			<style jsx>{`
                .btn-open-modal {
                    padding: 10px 20px;
                    background-color: #007bff;
                    border: none;
                    color: white;
                    border-radius: 5px;
                    cursor: pointer;
                    font-size: 1rem;
                }
                .btn-open-modal:hover {
                    background-color: #0056b3;
                }
                .modal-backdrop {
                    position: fixed;
                    top: 0; left: 0; right: 0; bottom: 0;
                    background: rgba(0, 0, 0, 0.6);
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    z-index: 9999;
                }
                .modal-content {
                    background: white;
                    padding: 20px;
                    border-radius: 10px;
                    max-width: 600px;
                    max-height: 80vh;
                    overflow-y: auto;
                    position: relative;
                    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
                }
                .modal-close {
                    position: absolute;
                    top: 10px;
                    right: 15px;
                    font-size: 1.5rem;
                    background: none;
                    border: none;
                    cursor: pointer;
                    color: #333;
                }
                .image-list {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 15px;
                    margin-top: 10px;
                }
                .image-item {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    width: 120px;
                    word-break: break-word;
                }
                .image-name {
                    margin-top: 6px;
                    font-size: 0.9rem;
                    color: #555;
                    text-align: center;
                }
            `}</style>
		</>
	);
}
