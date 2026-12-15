import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Share, Ad } from './parts';
import { Rel } from './cards';
import gfm from 'remark-gfm';
import '../css/md.css';
import useFetch from './utils/useFetch';
import SafeImage from './utils/SafeImage';
import { normalizeArticleDetail } from '../api';
import { formatDate } from './utils/date';
import { useSite } from './utils/site';
import Comment from './parts/Comment';

function setPageMeta(attribute, key, content) {
	let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
	if (!element) {
		element = document.createElement('meta');
		element.setAttribute(attribute, key);
		document.head.appendChild(element);
	}
	element.setAttribute('content', content || '');
}

export default function Content({ enlace }) {
	const site = useSite();
	const [coverError, setCoverError] = useState(false);
	const { data: article, error, loading } = useFetch(
		`/articles/${encodeURIComponent(enlace)}`,
		'GET',
		null,
		{ transform: normalizeArticleDetail }
	);

	useEffect(() => {
		const restore = () => {
			document.title = site.titulo;
			setPageMeta('name', 'description', site.descripcion);
			setPageMeta('property', 'og:title', site.titulo);
			setPageMeta('property', 'og:description', site.descripcion);
			setPageMeta('property', 'og:type', 'website');
		};

		if (!article?.titulo) {
			if (!loading) {
				document.title = `No encontrado | ${site.nombre}`;
				setPageMeta('name', 'description', 'La página que buscas no existe o fue movida.');
			}
			return restore;
		}

		const description = article.descripcion || site.descripcion || '';
		document.title = `${article.titulo} | ${site.nombre}`;
		setPageMeta('name', 'description', description);
		setPageMeta('property', 'og:title', article.titulo);
		setPageMeta('property', 'og:description', description);
		setPageMeta('property', 'og:type', 'article');

		return restore;
	}, [article, error, loading, site.nombre, site.titulo, site.descripcion]);

	useEffect(() => {
		setCoverError(false);
	}, [article?.img]);

	if (loading) return <p>Cargando…</p>;

	if (error || !article || !article.titulo) {
		return (
			<div className="content">
				<h1 className="title">No encontrado</h1>
				<p>El artículo que buscas no existe o ya no está publicado.</p>
				<p><a href="/">Volver al inicio</a></p>
			</div>
		);
	}

	return (
		<div className="content">
			<h1 className="title">{article.titulo}</h1>
			<h2 className="author">por: {article.autor}</h2>

			<div className="info">
				<span>
					{article.vistas} {article.vistas === 1 ? 'vista' : 'vistas'}
				</span>
				{article.categoria && (
					<>
						<span className="separator"> | </span>
						<span>{article.categoria}</span>
					</>
				)}
				<span className="separator"> | </span>
				<time dateTime={article.fecha || ''}>
					{formatDate(article.fecha)}
				</time>
			</div>

			{article.img && !coverError && (
				<figure className="article-cover">
					<SafeImage
						src={article.img}
						alt={article.titulo}
						width="1200"
						height="675"
						fetchPriority="high"
						onError={() => setCoverError(true)}
					/>
					{article.descripcion && <figcaption>{article.descripcion}</figcaption>}
				</figure>
			)}

			<div className="markdown-body">
				<ReactMarkdown
					remarkPlugins={[gfm]}
					components={{
						img: ({ node: _node, ...props }) => (
							<figure>
								<SafeImage {...props} loading="lazy" />
								{props.alt && <figcaption>{props.alt}</figcaption>}
							</figure>
						),
					}}
				>
					{article.contenido}
				</ReactMarkdown>
			</div>

			<Comment slug={article.enlace} />

			<Ad ubicacion="inline" />

			<Share article={article} />
			<Rel
				limit={3}
				enlace={article.enlace}
				categoria={article.categoriaSlug}
			/>
		</div>
	);
}
