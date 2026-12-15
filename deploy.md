# Deploy

## API → alwaysdata

- Host: `ssh-notired.alwaysdata.net`
- Usuario: `notired`
- API: `https://notired.alwaysdata.net/api/v1/`
- Medios: `https://notired.alwaysdata.net/media`
- Código: `~/www/api`
- Config: `~/www/api/.env`
- Base de datos y usuario: se crean en el panel de alwaysdata.
- Subir medios a `~/www/media`.

Actualizar el API desde el proyecto local:

```bash
cd /home/mps/Proyectos/infocamiri

tar \
  --exclude='api/.env' \
  --exclude='api/api.zip' \
  --exclude='api/database' \
  --exclude='api/tests' \
  -czf - api | ssh notired@ssh-notired.alwaysdata.net 'tar -xzf - -C ~/www'
```
o subir directamente por scp a /home/notired/www/api
El `.env` de producción ya está en el servidor. No subir el `.env` local.

Comprobar:

```bash
curl -i -H "Origin: https://camiri.mpps.qzz.io" \
  "https://notired.alwaysdata.net/api/v1/site?ciudad=camiri"
```

Debe devolver JSON y `Access-Control-Allow-Origin`.

## Sitio → Cloudflare Worker

- Worker: `wild-river-e969`
- Config: `wrangler.jsonc`
- Build: `dist/`
- Dominios: se agregan en **Workers & Pages → wild-river-e969 → Settings → Domains & Routes**.
- Cada ciudad es un dominio aparte (`camiri`, `robore`, etc.). No hay comodín.

Publicar:

```bash
cd /home/mps/Proyectos/infocamiri
pnpm build
npx wrangler deploy
```

Si Wrangler no está logueado:

```bash
npx wrangler login
```

## Panel

```bash
cd /home/mps/Proyectos/infocamiri
pnpm --dir adminpanel build
```

Subir `adminpanel/dist/` al hosting del panel.

## Archivos `.env`

- `.env` → sitio (raíz)
- `adminpanel/.env` → panel
- `api/.env` → API (solo en el servidor)

Cada uno es independiente.
