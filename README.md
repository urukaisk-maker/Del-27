# DEL 27 — Bienvenida 2027

Aplicación web estática y PWA para celebrar la llegada de 2027. Está hecha con HTML, CSS y JavaScript nativos, sin frameworks ni servidor propio, y utiliza rutas relativas para publicarse en GitHub Pages.

## Funciones

- Cuenta atrás en vivo hasta el 1 de enero de 2027 y celebración cuando llega el año.
- Relojes de Tokio, Sídney, Madrid, Londres, Nueva York y Ciudad de México.
- Fuegos artificiales animados y Modo TV / Fiesta, con pantalla completa y bloqueo de pantalla cuando el navegador lo permite.
- Emisoras de radio en directo con búsqueda por nombre o país, géneros, filtro de emisoras en español y favoritos.
- Reproducción persistente de audio, con controles de pausa, parada y volumen.
- Búsqueda de vídeos de Internet Archive, categorías rápidas, favoritos y reproductor integrado.
- Reproducción de enlaces o identificadores de YouTube mediante el dominio de privacidad mejorada `youtube-nocookie.com`.
- Efemérides del día consultadas en Wikipedia en español.
- Instalación como aplicación cuando el navegador ofrece esa opción, y función para compartir el enlace.
- Interfaz adaptable a móvil, tableta, ordenador y pantalla grande; respeta la preferencia de movimiento reducido.
- Favoritos guardados en el almacenamiento local del navegador. No se envían a un servidor de DEL 27.
- Caché local de la aplicación para facilitar el uso sin conexión. Las búsquedas y retransmisiones requieren conexión.

## APIs y servicios gratuitos

- **Radio Browser:** búsqueda de emisoras mediante sus servidores HTTPS `de1.api.radio-browser.info`, `nl1.api.radio-browser.info` y `at1.api.radio-browser.info`. Se priorizan emisoras en español y se muestran solo streams HTTPS activos.
- **Internet Archive:** búsqueda de vídeos en `archive.org/advancedsearch.php`, limitada a elementos del tipo `movies`. Se prueban primero consultas en español y, si no hay resultados, una consulta más amplia.
- **Wikipedia en español:** efemérides del día mediante `es.wikipedia.org/api/rest_v1/feed/onthisday/events/`.
- **Reproductores integrados:** `archive.org/embed/` para vídeos de Internet Archive y `www.youtube-nocookie.com/embed/` para YouTube. No requieren una clave de API.

Estos servicios son externos a DEL 27 y su disponibilidad depende de sus propios servidores y de la conexión del dispositivo.

## Atajos de teclado

| Tecla | Acción |
| --- | --- |
| `F` | Lanzar fuegos artificiales |
| `Espacio` | Pausar o reanudar la música, cuando el foco no está en un campo de texto o control |
| `Escape` | Salir del Modo TV / Fiesta o cerrar el reproductor de vídeo |
| `1`–`4` | Abrir Inicio, Música, Vídeos o Deseos |
| `←` / `→` y `↑` / `↓` | Desplazarse entre pestañas cuando una pestaña tiene el foco |
| `Inicio` / `Fin` | Ir a la primera o última pestaña enfocada |

## Prueba local

Para que el manifiesto y el trabajador de servicio funcionen, sirve los archivos mediante HTTP en vez de abrir `index.html` directamente:

```bash
python3 -m http.server 8000
```

Abre `http://localhost:8000/` en el navegador. El trabajador de servicio se registra en localhost y en sitios servidos mediante HTTPS.

## Publicación en GitHub Pages

1. Coloca los archivos y carpetas del proyecto en la raíz del repositorio, conservando su estructura.
2. Publica la rama deseada en GitHub y abre la configuración del repositorio, sección **Páginas**.
3. En el método de publicación, selecciona **Implementar desde una rama**, elige la rama y la carpeta raíz (`/`), y guarda. Si GitHub muestra los nombres en inglés, estas opciones aparecen como «Pages» y «Deploy from a branch».
4. Espera a que finalice la publicación y abre la dirección que GitHub Pages muestra en esa sección.

La aplicación utiliza rutas relativas (`./`) para funcionar tanto en un dominio propio como en una dirección de proyecto de GitHub Pages. La instalación PWA depende de que el navegador cumpla sus requisitos de instalación y de que la página se sirva por HTTPS o localhost.

## Estructura

- `index.html`: contenido, secciones, navegación y reproductores.
- `css/styles.css`: estilos adaptables, accesibilidad visual y animaciones.
- `js/app.js`: navegación, cuenta atrás, relojes, fuegos, Modo Fiesta, efemérides y funciones PWA.
- `js/musica.js`: búsqueda y reproducción de emisoras de Radio Browser.
- `js/videos.js`: búsquedas en Internet Archive y reproducción de vídeos.
- `sw.js`: caché de recursos locales y estrategia de red para las solicitudes externas.
- `manifest.json`: metadatos de instalación de la PWA.
- `assets/icon.svg`: icono de DEL 27.

## Créditos

Autoría: **Manuel Casimiro Carrasco**  
Marca: **Urukais KLick**  
Web: [https://urukais.com](https://urukais.com)  
© 2027 · DEL 27
