import React, { useState } from 'react';
import './upload.css'

const api = import.meta.env.VITE_APP_API_URL;
export default function Upload() {
    const [showModal, setShowModal] = useState(false);
    const [preview, setPreview] = useState(null);
    const [status, setStatus] = useState('');
	const [file, setFile] = useState(null);

    const handleFileChange = (e) => {
        setFile(e.target.files[0]);
	}
	const handleUpload = () =>{
		if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);

                canvas.toBlob((blob) => {
                    if (!blob) {
                        setStatus('Error al convertir a WebP');
                        return;
                    }

                    const webpUrl = URL.createObjectURL(blob);
                    setPreview(webpUrl);

                    const formData = new FormData();
                    formData.append('imagen', blob, 'archivo.webp');

                    setStatus('Subiendo...');

                    fetch(`${api}/upload/img`, {
                        method: 'POST',
                        body: formData,
                    })
                        .then(res => res.json())
                        .then(res => {
                            setStatus('Subido con éxito');
                            console.log(res);
                        })
                        .catch(err => {
                            console.error(err);
                            setStatus('Error al subir');
                        });
                }, 'image/webp', 0.8);
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    };

    return (
        <>
            <button onClick={() => setShowModal(true)} className="btn-open">
                Subir imagen
            </button>

            {showModal && (
                <div className="modal-overlay">
                    <div className="modal-content">
                        <h3 style={{ textAlign: 'center', color: '#1d4ed8' }}>Subir y convertir a WebP</h3>
                        <input type="file" accept="image/*" onChange={handleFileChange} />
                        {preview && <img src={preview} alt="Preview" style={{ maxWidth: '200px' }} />}
                        <p style={{ color: 'green' }}>{status}</p>

                        <button onClick={() => handleUpload()} className="btn-close">Subir</button>
                        <button onClick={() => setShowModal(false)} className="btn-close">Cerrar</button>
                    </div>
                </div>
            )}
        </>
    );
}
