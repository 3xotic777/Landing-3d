# Capa a Capa 3D

Galería de colecciones de impresión 3D con búsqueda por pieza o categoría. El expositor permite recorrer cada colección, girar los modelos disponibles y abrir sus fichas para cotizar por WhatsApp. La portada reproduce una simulación del dragón de cristal exportado de Tripo Studio.

La animación de portada se renderizó en Blender con el acabado Prisma boreal. Dura 30 segundos y se reproduce en bucle sin sonido. En `public/media/` hay dos tamaños de vídeo, cada uno en AV1 y H.264. El navegador elige una sola copia al cargar la portada. Con movimiento reducido se muestra `impresora-prisma.webp` hasta que la persona pulse reproducir.

## Desarrollo

Usa Node.js 24. Instala las dependencias con `npm ci` y arranca el sitio con `npm run dev`. `npm run build` genera el sitio público y el panel en `dist/`. Vercel publica la rama `main` con el preset Vite.

## Búsqueda y catálogo

La portada incluye las colecciones al compilar y las actualiza en el navegador desde Supabase. La función `api/catalogo.js` genera el mapa del sitio, las colecciones y las fichas con el catálogo público y la plantilla de Vite. No necesita claves privadas. Las fichas y colecciones consultan los precios en cada carga. Solo el mapa conserva la caché de Vercel. Al renombrar una pieza o colección, verifica sus enlaces compartidos porque su dirección deriva del nombre.

Usa `npm run preview` después de compilar para probar `/sitemap.xml`, `/dragones/` y `/dragones/dragon-de-cristal/` con el mismo renderizado. El servidor debe devolver 404 para piezas inexistentes. Una carpeta estática por sí sola no ejecuta la función.

### Repisa Junco

La ficha de Junco vende la versión física de 100 cm. El enlace de otras medidas abre una cotización por WhatsApp. El acabado predeterminado usa dos filamentos, sin pintura. El visor muestra el recorrido de los cajones. En public/guias solo se publican la guía de armado para el cliente y su PDF. Los proyectos de impresión y el cálculo del taller se conservan fuera de la web.

## Blanco y negro

La colección `/blanco-y-negro/` reúne doce diseños. Al Gato de Schrödinger, la Taza flotante, el Jarrón de tulipanes y la Banca de corazones con farol se suman Gatos Yin Yang, Astronauta enamorado, Historias que vuelan, Dragones del equilibrio, Melodía infinita, Fantasmita lector, Cubo imposible y Ajedrez de sobremesa.

Cada diseño tiene una ficha independiente, cuatro vistas de estudio y una clave `giro/` que se conserva al editar la ficha. En el cubo, el primer fotograma corresponde a la vista que completa la ilusión. En el ajedrez, el giro muestra el tablero con las 32 piezas en posición inicial. Los originales editables y de impresión se guardan en la carpeta del taller `Blanco-y-negro/`, fuera del sitio público.

En `src/piece-designs.json`, la opción `monochrome` elige el fondo gris y `detailView` describe el detalle para lectores de pantalla. Al pulsar **Acercar** se carga una segunda vista desde `public/disenos/detalle/`. Esta debe conservar las dimensiones, el orden y los 24 ángulos de la vista de `public/disenos/`. La cámara puede cambiar de altura y enfocar otra zona de la pieza.

Antes de dar de alta una figura nueva, publica y comprueba las imágenes. Después del alta, vuelve a compilar para que el HTML inicial incluya el enlace de la colección. Ejecuta `npm test` para verificar el mapa, las direcciones canónicas y las imágenes de cada acabado.

## Ángel del ocaso

La ficha de [Ángel del ocaso](https://capaco3d.com/personajes/angel-del-ocaso/) usa la clave `giro/angel-del-ocaso`. La primera imagen de la galería muestra la pieza en blanco. La segunda muestra el acabado a color. La portada cuadrada del catálogo proviene de un render de estudio independiente y se conserva al regenerar las vistas.

En `src/piece-designs.json`, `whiteBaseOnly` restringe la pieza sin diseño al color blanco. El servidor comprueba esta restricción al calcular el pedido. La versión digital se entrega como un ZIP privado con STL, 3MF y guía. Mantén el editable de Blender, el visor de taller y los archivos de impresión fuera de `public/` y de Git.

## Figuras, accesorios y piezas de ingeniería

Los tres Link, los dos Kratos y Sonic clásico se abren con «Pintada a mano». Las figuras con más de cuatro tonos también incluyen trabajo de pintura en «Con diseño». Los dos Mario usan cinco tonos. El durazno del rostro se distingue del marfil de los guantes. Mantén la clave de cada visor y sus imágenes si cambias el nombre de una ficha.

[Accesorios](https://capaco3d.com/accesorios/) agrupa portacelulares, soportes y carcasas de control, el organizador de videojuegos y los separadores de libros. El taller confirma las medidas antes de fabricar una carcasa. Las cuatro rutas antiguas de Videojuegos y la ruta de Jarrón Marea redirigen a las fichas vigentes. El mapa incluye solo las direcciones canónicas.

En [Ingeniería](https://capaco3d.com/ingenieria/) solo se ofrecen «Un color» y «Combinar». La restricción también se aplica a las búsquedas y enlaces antiguos. Las ocho referencias del PDF mantienen su precio en un color. Las combinaciones y piezas sin tarifa quedan a cotizar. El enlace al formulario permite adjuntar un croquis con medidas.

Los enlaces `#motores`, `#organizadores`, `#montaje` y `#electronica` filtran la colección. Cada entrada en `src/engineering.json` usa la clave de modelo y define un grupo, el color inicial de la foto y, si falta en el tarifario, la medida exterior del ejemplo en milímetros. Las piezas nuevas sin grupo aparecen en «Todas». Para agregar una referencia con giro, publica primero las dos fotos, la miniatura y los atlas de giro y filamento. Después de agregar su ficha al panel, vuelve a compilar para actualizar los conteos de portada.

Los soportes, carcasas y ejemplos técnicos usan atlas de 24 vistas. Las figuras de estudio sin giro tienen cuatro fotografías digitales por pieza con mapas de iluminación y altura en `public/filamentos/fotos/`. El selector reconoce estas fotos mediante la clave de la primera imagen en `src/piece-designs.json` y la propiedad `studio`. Si cambias la foto inicial por otra subida al panel, se muestra como una foto convencional. Los archivos de fabricación y las fuentes CAD quedan en las carpetas de trabajo del taller, fuera de los recursos públicos.

Conserva la etiqueta pública de verificación de Google en `index.html`. En [Search Console](https://search.google.com/search-console?resource_id=https%3A%2F%2Fcapaco3d.com%2F) puedes consultar qué búsquedas llevan visitas, revisar la indexación e inspeccionar una URL. Analytics también muestra las consultas y el tráfico orgánico en **Informes → Search Console**.

Las colecciones usan los textos de `src/collections.js`. Las fichas usan `server/product-copy.json` cuando coinciden la clave y el nombre de la pieza. Una pieza con tarifa muestra el precio del acabado físico seleccionado en COP en la ficha y en los datos de producto. Las descargas tienen su propio precio. Las piezas disponibles solo por cotización se describen como un servicio por encargo. El mapa incluye las imágenes públicas del catálogo.

La selección inicial coincide con la imagen en color o el acabado pintado cuando está disponible. Ingeniería conserva el color de la muestra. Para actualizar las vistas a partir de los recursos del catálogo ejecuta `node tools/design-previews.js`, revisa las imágenes generadas y comprueba sus descripciones en `src/image-captions.json`. Después ejecuta las pruebas y vuelve a compilar.

Ejecuta `npm test` para comprobar las rutas y el HTML con un catálogo de prueba sin conexión.

## Google Analytics 4

La cuenta del taller contiene la propiedad **Capa a Capa 3D · capaco3d.com**. Su flujo web usa el ID público `G-Q6FDSK52RM` en `src/analytics.js`. La etiqueta solo se carga tras aceptar cookies en el dominio de producción, tanto en la portada como en `/cotizar/`. El panel, los entornos de desarrollo y las vistas previas de Vercel quedan excluidos. El botón **Privacidad** del pie permite cambiar la elección.

En **Informes → Tiempo real** se pueden comprobar las visitas. Cada página envía una sola vista al cargar la etiqueta. `view_item_list` identifica la colección y `view_item` la figura mostrada. `contact_click` identifica el canal mediante `method` (`whatsapp`, `instagram` o `email`). `generate_lead` solo se registra cuando el servidor confirma la cotización.

La medición mejorada del flujo conserva las cargas de página y los desplazamientos. Mantén desactivados el historial de navegación, los clics salientes y la detección de búsquedas y formularios para evitar eventos duplicados y el envío de enlaces con mensajes de WhatsApp. No añadas otra etiqueta de Analytics o Tag Manager a estas páginas.

## Cotizaciones personalizadas

El formulario de `/cotizar/` envía el nombre, el celular y una imagen opcional a `/api/cotizaciones`. La función manda un correo a `capa3d@capaco3d.com` por SMTP de Hostinger y confirma la solicitud cuando el servidor de correo la acepta. Envía la imagen como adjunto WebP y mantiene los datos de contacto y la imagen fuera del catálogo y de su base de datos.

Configura `COTIZACIONES_SMTP_PASSWORD` como secreto de **Production** en Vercel con la contraseña del buzón del taller. Tras cambiarlo, vuelve a desplegar. Para probar la función en desarrollo, usa `vercel dev` con una credencial de prueba configurada para ese entorno. El formulario admite JPG, PNG y WebP de hasta 4 MB.

## Avisos de ventas

El primer cambio confirmado a `paid` crea un único aviso por pedido en `shop_sale_notifications`, con RLS y sin acceso desde las cuentas de clientes. Al confirmar la transacción, `pg_net` envía un código de un solo uso a `/api/aviso-venta`. La función de Supabase `aviso-venta` reclama el aviso de forma atómica y comprueba de nuevo que el pedido esté pagado. Solo devuelve referencia, tipo, pieza, acabado, unidades y total. Vercel usa la misma cuenta de Hostinger de las cotizaciones y un destinatario fijo. Los datos del comprador se consultan en [Pedidos](https://capaco3d.com/admin/#pedidos).

Para instalarlo, publica primero la función de Supabase y el endpoint en Vercel y luego aplica la migración `aviso_venta_aprobada`. El aviso es independiente del proceso de pago y de la descarga. El estado `sent` indica aceptación por SMTP. Si el aviso queda en `failed`, `uncertain`, `sending` o en cola con el plazo vencido, comprueba el buzón y la referencia antes de intervenir para evitar duplicados. Las pruebas de `npm test` simulan el transporte y no envían correos.

## Catálogo

Al entrar en una colección se abre la primera figura. Cada pieza recuerda su selección de filamentos mientras la página está abierta. El catálogo ofrece blanco, tonos individuales y combinaciones de hasta cuatro colores ordenados desde la base. El enlace a WhatsApp incluye la pieza, el acabado, las medidas y el precio de referencia cuando está disponible.

Los precios originales del catálogo «Con diseño» se guardan en `src/piece-prices.json` con la misma clave de modelo o foto que en `src/piece-designs.json`. Cada entrada tiene la medida de referencia (`size`) y los importes enteros en COP por unidad con impuestos incluidos. Usa `single` para cualquier color individual y `design` o `painted` para el acabado especial. «Combinar» y las piezas sin tarifa muestran «A cotizar». Las 16 piezas adicionales de Ingeniería usan `src/engineering-prices.json`. El envío se cobra una vez por pedido físico. Es gratis en Bogotá D.C. y cuesta $10.000 en el resto de Colombia.

### Precios y promociones

Para los acabados de la colección de castillos y figuras, el taller calculó la mano de obra a $25.000 COP por hora de trabajo activo y sumó la pintura y los insumos por separado. En las repisas el montaje y el adhesivo también forman parte de la tarifa de un solo color. Los precios se redondearon al millar más cercano. Las veinte novedades usan las tarifas de `src/piece-prices.json`. Los cambios de las piezas anteriores se guardan en `price_design` y se pueden editar en el panel, incluido el color del llavero Búho. Restaurar las tarifas originales elimina esos ajustes.

En [Precios](https://capaco3d.com/admin/#precios), busca la pieza o filtra por colección. Pulsa **Editar**, escribe los valores en pesos colombianos enteros (por ejemplo, 95000 o 95.000) y selecciona **Guardar precios**. También puedes acceder desde **Piezas → Precios**. La columna de venta muestra el resultado con las ofertas vigentes. Para recuperar el importe inicial, borra el campo de esa opción o pulsa **Restaurar precios originales** y guarda los cambios.

En [Promociones](https://capaco3d.com/admin/#promociones), selecciona **Nueva promoción**. Aplica un porcentaje del 1 al 99 % a una pieza, una colección o el catálogo. Para indicar un precio final, elige una sola pieza y una opción concreta. Revisa el alcance, los ejemplos y las fechas antes de publicar. La oferta cubre el último día completo en Colombia. Sin fecha de cierre seguirá activa hasta pausarla o eliminarla. Si coinciden ofertas, se aplica el precio más bajo por unidad, redondeado al peso. El envío queda fuera del descuento. Los pedidos ya creados conservan su importe.

La migración `precios_promociones` añade tarifas opcionales en `catalog_pieces` y reglas en `catalog_promotions`. El panel guarda únicamente los campos modificados y comprueba la revisión de cada registro. Las políticas RLS limitan la escritura a los editores y la lectura pública a las ofertas vigentes. El servidor recalcula los importes con `src/pricing.js`. Cambiar una tarifa en el panel no habilita acabados inexistentes, mezclas personalizadas ni archivos sin una descarga verificada.

El plazo habitual de 5 a 15 días hábiles desde la aprobación del pago incluye 3 a 10 de preparación y 2 a 5 de transporte. Para las figuras individuales Áurea, Nácar, Xenomorfo y Predator y para la colección de Hogwarts se aplican 8 a 15 días hábiles de preparación y 2 a 5 de transporte, de 10 a 20 en total. Los pedidos mixtos toman el plazo más largo. Si el pedido incluye la colección Alien vs. Predator o una de las tres repisas de castillo se aplican 18 a 25 de preparación y los mismos 2 a 5 de transporte, con un total de 20 a 30 días hábiles. La colección Pequeños guerreros tarda de 30 a 45 días hábiles. Las descargas se habilitan al aprobarse el pago. Si cambian los plazos, revisa `src/finishes.js`, `src/product-offer.js`, `devoluciones/index.html`, la portada y las preguntas de cotización. La confirmación del pedido usa los identificadores de las piezas que requieren más tiempo de preparación. El plazo comercial de 5 días calendario para informar defectos es independiente del retracto y la garantía legal.

### Reseñas por modelo

En `/admin/#resenas` el taller puede publicar u ocultar opiniones sin cambiar notas ni textos. Las críticas se tratan igual que las opiniones favorables. Para separar reseñas de datos privados se muestra únicamente el nombre público, el comentario, la nota, el tipo de compra y la fecha. No publiques datos de contacto ni referencias de pedido.

La migración `resenas_compra_verificada` y la función de Supabase `resenas` se instalan antes de la web. La función recibe la referencia y el correo por POST y verifica en la base que el pedido esté pagado y contenga el modelo. No usa la clave de descarga. Los permisos de columna y RLS limitan la lectura pública a las reseñas publicadas, y solo los editores pueden cambiar su estado. El promedio usa todas las opiniones publicadas de la pieza. La ficha muestra seis por página y genera `review` y `aggregateRating` solo cuando hay opiniones visibles. Para probar usa datos locales y `npm test`.

### Pedidos y descargas

La página `/pago/` y la función de Supabase `mercado-pago` comparten las mismas reglas de precios. El servidor consulta la ficha, verifica la selección, recalcula el total y rechaza diferencias antes de solicitar una orden. La tienda mantiene las consultas por WhatsApp cuando el cobro en línea está desactivado. En `/admin/`, la pestaña Pedidos permite consultar el estado, ver la entrega y volver a verificar el pago. Solo se deben despachar pedidos aprobados.

El carrito de `src/cart.js` acepta hasta 99 unidades y 80 variantes de todas las colecciones. Conserva los enlaces anteriores de Llaveritos. Los acabados sin precio se pueden consultar por WhatsApp y permanecen en el carrito al pagar los demás artículos. Los archivos entran una sola vez por diseño. Un pedido mixto requiere dirección y paga un solo envío según el destino.

En las compras con varios artículos, `shop_orders.items` contiene las cantidades, los acabados y los importes reales. La fila de la orden puede representar el lote completo con cantidad 1. `kind` indica si hay que despachar algo. Las rutas privadas de los ZIP están en `download_paths`, en el mismo orden que los artículos digitales. El panel y el aviso de venta solo usan el desglose de artículos. Para actualizar una instalación existente aplica `carrito_catalogo`, publica las funciones `mercado-pago` y `aviso-venta` y despliega la web.

1. Aplica la migración de pedidos y configura una aplicación de [Checkout Pro con Orders en Colombia](https://www.mercadopago.com.co/developers/es/docs/checkout-pro-orders/create-order). En [notificaciones de producción](https://www.mercadopago.com.co/developers/es/docs/checkout-pro-orders/notifications) selecciona el evento de órdenes y usa la URL de la función con el sufijo `/webhook`.
2. Guarda en los secretos de las funciones de Supabase `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` y `MERCADOPAGO_SELLER_ID` (identificador numérico del vendedor). Mantén los valores fuera del código, las capturas y el navegador de los compradores. El servicio comprueba la cuenta de producción de Colombia antes de habilitar compras.
3. Ejecuta `npm test` y `npm run build`. Publica la función incluyendo sus dependencias de `src/` y despliega el sitio. Si modificas el código compartido de precios, los acabados o los paquetes, actualiza **ambos** despliegues. Los cambios de precios y promociones guardados desde el panel se aplican sin desplegar de nuevo. Las notificaciones requieren firma, y el estado de la orden se consulta directamente con el proveedor. El retorno del navegador por sí solo nunca habilita la descarga.
4. En `src/print-files.json`, cada registro vincula una ficha y su referencia a un ZIP privado del depósito `print-files`. La ruta sigue la forma `<clave>/<primeros 20 caracteres del SHA-256>.zip`. Verifica el contenido y los permisos de distribución, sube la versión privada y comprueba su integridad antes de agregarla al índice. Conserva las versiones anteriores para pedidos ya pagados. No subas archivos de fabricación a Git ni a `public/`.

Un pedido solo de archivos se entrega sin gastos de envío. El cliente puede volver a descargar sus archivos en el navegador de compra o con su enlace privado. La referencia pública del pedido no basta para solicitar un ZIP. La tienda verifica de nuevo la orden antes de emitir cada enlace de almacenamiento, que caduca en 90 segundos. El acceso se interrumpe si la orden deja de estar acreditada.

Los GLB del panel admiten el cambio de color directamente sobre la malla. Las vistas de `public/filamentos/` ofrecen 24 ángulos y codifican luz, altura y silueta para colorear solo la figura. Los modelos de fábrica también tienen una vista giratoria de respaldo para dispositivos sin WebGL. Las piezas con fotografías permiten recorrer las imágenes originales y elegir el color del pedido.

El panel está en `/admin/`. Permite gestionar secciones, títulos, descripciones, créditos, enlaces de Tripo, orden, imágenes de portada, galerías y modelos GLB de hasta 25 MB. Los cambios se leen directamente desde Supabase. Para eliminar una sección que contiene piezas, muévelas primero a otra sección.

La autenticación usa Supabase Auth. Cada editor necesita una cuenta y su UUID en `public.catalog_editors`. Solo un administrador del proyecto puede autorizar editores. Las políticas de la base de datos y de Storage controlan la escritura. La clave publicable del cliente identifica el proyecto.

Las migraciones de `supabase/migrations/` recrean el esquema y el catálogo inicial en orden cronológico. Las imágenes que se suben en el panel se guardan en el bucket `catalogo`.

## Modelos y fotografías

Las vistas de los proyectos de impresión añadidos al catálogo se generan a partir de los archivos 3MF del taller. Cada imagen de `public/giros/` contiene 24 ángulos de una pieza o de sus componentes. Las fichas de los kits muestran una fotografía del conjunto montado y permiten girar el despiece. El panel conserva estas vistas al editar una ficha y permite quitarlas o reemplazarlas con un GLB.

Las piezas de Tripo de la carpeta `public/modelos/coleccion` tienen una portada WebP renderizada a partir de su propia malla. La ficha carga el GLB al abrir la vista 3D. Los créditos y el enlace de origen, cuando se conoce, se pueden editar en el panel.

- **Dragón de cristal y Dragón unicornio.** Modelos 3MF de Tripo Studio y referencias en color aportados por el taller. Las versiones web conservan el relieve y se muestran sin pintar. Los GLB se cargan al abrir la vista interactiva.
- **Dragón oriental y Esfinge con cabeza de grifo.** Escaneos adaptados para el visor de [Plastic Dragon](https://threedscans.com/uncategorized/dragon_1/) y [Seated Sphinx with Griffin Head](https://threedscans.com/uncategorized/seated-sphinx-with-griffin-head/) del archivo Three D Scans.
- **Calavera de estudio.** Modelo de Vladimir Petkovic adaptado a un acabado sin pintar. [Fuente y licencia CC0](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ScatteringSkull).
- **Jarrón Lirio de Seda, repisas, castillos y accesorios nuevos.** Modelos paramétricos de Blender. Los libros, el celular, las cajas y el control que ilustran la escala se ocultan al consultar la pieza sola. Los archivos de impresión y las guías de montaje se guardan en el taller.
- Las fotografías y referencias de macetas, joyero, jarrón de corazones y escudos fueron aportadas por el taller.
