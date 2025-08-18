import React, { useState, useEffect } from 'react'
import Search from './Search'
import './css/panel.css'
const api = import.meta.env.VITE_APP_API_URL;

export default function Panel() {
	const [list, setList] = useState([]);
	useEffect(() => {
		console.log("Fetching list", api);
		fetch(`${api}/arts`)
			.then(response => response.json())
			.then(data => {
				setList(data)
			})
			.catch(error => {
				console.error('Ha ocurrido un error:', error);
			});

	}, []);

	function toggleTree(e) {
		const parentLi = e.target.parentNode;
		const childUl = parentLi.querySelector('ul');
		if (childUl) {
			childUl.hidden = !childUl.hidden;
		}
	};

	function groupArticlesByCategory() {
		const categories = Array.from(new Set(list.map(art => art.categoria))).sort();

		const groupedArticles = categories.map(category => {
			const articlesInCategory = list.filter(art => art.categoria === category);

			return (
				<li key={category}>
					<span>{category}</span>
					<ul>
						{articlesInCategory.map(art => (
							<li key={art.id}>
								<span><a href={"?l=" + art.enlace}>{art.titulo}</a></span>
							</li>
						))}
					</ul>
				</li>
			);
		});

		return groupedArticles;
	}
	return (
		<div className="panel" id="panel">
			<Search articulos={list} setArticulos={setList} />
			<div className="tree" >
				<ul>
					<li><span>/</span></li>
					<ul onClick={toggleTree}>
						<li><span><a href="/">index</a></span></li>
						<li>
							<span>Articulos/</span>
							<ul>
								{groupArticlesByCategory()}
							</ul>
						</li>

					</ul>
				</ul>

			</div>
			<div className="social">
				<a href="https://github.com/mmppppss">GH</a>
				<a href="https://facebook.com/mmppppss">FB</a>
				<a href="https://ig.me/mmppppss">IG</a>
			</div>
		</div>
	);
}
