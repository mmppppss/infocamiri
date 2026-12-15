import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import fs from 'fs'

/**
 * site.config.json es la identidad GLOBAL y de reserva del sitio.
 *
 * La identidad visible (nombre, título, colores y logo) de cada ciudad llega
 * del API (`GET /api/v1/site`, resuelto por Host). Este archivo define la
 * plantilla de esos textos y los valores con los que arranca la web mientras
 * responde el API, además de las redes y el sitemap del shell PHP.
 *
 * index.html no escribe ningún nombre: este plugin lo inyecta desde la
 * propia configuración (ver `metasSitio`).
 */
const site = JSON.parse(fs.readFileSync('./site.config.json', 'utf8'))

/** Escapa texto para ir dentro de un elemento HTML (el <title> va como
 *  `children` y Vite lo inserta tal cual; los atributos los escapa Vite). */
const escaparTexto = (valor) =>
	String(valor ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')

/**
 * Inyecta las metas de identidad en index.html.
 *
 * Vite escapa los atributos por nosotros (serializeAttrs → escape-html),
 * así que los valores van en crudo; solo el contenido del <title> se
 * escapa aquí.
 */
function metasSitio(cfg) {
	const nombre = cfg.nombre || ''
	const titulo = cfg.titulo || nombre
	const descripcion = cfg.descripcion || ''
	const url = String(cfg.url || '').replace(/\/+$/, '')
	// og:image usa imagenCompartir si existe: imagenPorDefecto es el logo del
	// menú (48x48) y se vería diminuto como miniatura en redes sociales.
	const imagenRuta = cfg.imagenCompartir || cfg.imagenPorDefecto
	const imagen = imagenRuta
		? url + '/' + String(imagenRuta).replace(/^\/+/, '')
		: ''

	const meta = (attrs) => ({ tag: 'meta', attrs, injectTo: 'head' })

	return {
		name: 'metas-sitio',
		transformIndexHtml(html) {
			return {
				html: html.replace(
					/<html lang="[^"]*">/,
					`<html lang="${cfg.idioma || 'es'}">`
				),
				tags: [
					{ tag: 'title', children: escaparTexto(titulo), injectTo: 'head' },
					meta({ name: 'description', content: descripcion }),
					meta({ name: 'robots', content: 'index, follow' }),
					cfg.themeColor && meta({ name: 'theme-color', content: cfg.themeColor }),
					meta({ property: 'og:site_name', content: nombre }),
					meta({ property: 'og:title', content: titulo }),
					meta({ property: 'og:description', content: descripcion }),
					meta({ property: 'og:type', content: 'website' }),
					meta({ property: 'og:locale', content: cfg.locale || cfg.idioma || 'es' }),
					imagen && meta({ property: 'og:image', content: imagen }),
					meta({ name: 'twitter:card', content: 'summary_large_image' }),
					cfg.favicon && {
						tag: 'link',
						attrs: { rel: 'icon', href: cfg.favicon },
						injectTo: 'head',
					},
				].filter(Boolean),
			}
		},
	}
}

export default defineConfig(() => {
  return {
    plugins: [react(), metasSitio(site)],

    resolve: {
      alias: {
        // Import directo desde cualquier profundidad del árbol
        '@site': new URL('./site.config.json', import.meta.url).pathname,
      },
    },

    server: {
      // En desarrollo la ciudad se resuelve por Host, igual que en producción.
      // changeOrigin se deja en false para que llegue `robore.localhost` al API
      // y el tenant sea Roboré, no el DEFAULT_CITY.
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: false,
        },
        '/media': {
          target: 'http://127.0.0.1:8001',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/media/, ''),
        },
      },
    },

    build: {
      // El manifiesto lo lee api/site.php para localizar el bundle en vez de
      // tener el hash escrito a mano en el HTML.
      manifest: true,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },

  }
})
