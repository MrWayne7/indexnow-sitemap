# indexnow-sitemap

Avísales a los buscadores que tus páginas cambiaron, directo desde tu sitemap. Usa [IndexNow](https://www.indexnow.org), que funciona con Bing, Yandex y otros. Google no usa IndexNow.

Sin dependencias. Necesita Node 18.3 o más nuevo.

[Read in English](README.md)

## Cómo empezar

1. Crea una clave en la carpeta pública de tu sitio:

```sh
npx github:MrWayne7/indexnow-sitemap init public
```

2. Despliega, para que `https://tu-sitio.com/<clave>.txt` quede en línea.

3. Revisa la lista y envíala:

```sh
npx github:MrWayne7/indexnow-sitemap https://tu-sitio.com --dry-run
npx github:MrWayne7/indexnow-sitemap https://tu-sitio.com --key <clave>
```

Las opciones y la GitHub Action están en el [README en inglés](README.md#options). El aviso no garantiza que una página quede indexada.

Licencia MIT.
