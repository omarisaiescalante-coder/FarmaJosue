# Base de datos del sistema

Para los procedimientos diarios de la farmacia, consulta el [manual de usuario](MANUAL-USUARIO.md).

El sistema utiliza once tablas: usuarios, medicamentos, medicamento_presentaciones,
distribuidores, compras, lote, lote_ediciones, clientes, ventas, detalles_venta y detalle_venta_lotes.

La conexión predeterminada se configura en `database.js` y usa `localhost`,
puerto `3306` y base `JosueFarma`. Si otra computadora usa valores diferentes,
puede configurar `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`
en su entorno para usar su propia conexión.

Para una base existente, cerrar la aplicacion y ejecutar npm run migrar.
El comando guarda primero un respaldo SQL en respaldos/ y agrega los campos y tablas
faltantes sin eliminar registros ni columnas historicas. Se puede ejecutar nuevamente.
El respaldo se restaura en una base vacia seleccionada previamente con USE.
limpiar-esquema.js redirige a esta misma actualizacion y ya no elimina ventas.

Para reiniciar la base, ejecutar JosueFarma.sql completo: elimina los datos actuales,
crea las once tablas e inserta los datos iniciales. Es el unico archivo de instalacion.
La migracion lee de ese archivo solo las definiciones necesarias de tablas;
no ejecuta la eliminacion de la base ni las inserciones iniciales.

Compras convierte cajas y empaques a unidades de inventario y registra los precios
por presentacion. Ventas valida la sesion activa, la receta y las existencias dentro
de una transaccion; descuenta primero los lotes vigentes de menor vencimiento y
conserva la relacion entre cada detalle y sus lotes. Facturas consulta las ventas
registradas, incluidas las historicas sin cliente, y permite imprimirlas.
Los detalles conservan la presentacion y el precio cobrado al vender.

Los lotes nuevos guardan tipo_medicamento y modalidad_venta (Caja o Caja y unidad).
cantidad_empaques indica las cajas recibidas; cantidad_disponible conserva unidades
internas según paquetes_por_caja y unidades_por_blister. Los precios de compra
adicionales se guardan en precio_compra_contenido y precio_compra_unidad.
medicamento_presentaciones.id_lote relaciona cada precio y equivalencia con su lote;
Ventas solo ofrece las presentaciones registradas de lotes vigentes y descuenta
el lote seleccionado. Los registros anteriores conservan id_lote nulo y su flujo
de descuento por vencimiento, sin consumir los lotes de la modalidad nueva.
La restriccion de receta medica sigue siendo independiente de modalidad_venta.
Ejecutar npm run test:modalidades verifica los ocho escenarios contra MySQL en
transacciones que se revierten, sin conservar compras ni ventas de prueba.

El detalle del Inventario de Lotes permite editar cada lote dentro de su tarjeta.
nombre_medicamento es un nombre local del lote y no renombra los demás lotes.
razon_edicion y fecha_edicion conservan el motivo y la fecha de la última edición;
lote_ediciones conserva cada nueva edición y permite elegir su fecha para consultar
el motivo y el usuario que la realizó. La migración incorpora la última edición de los registros anteriores;
las ediciones previas que no fueron almacenadas no pueden recuperarse.
revision evita sobrescribir una edición que otra ventana haya guardado.
Los cambios recalculan el total de la compra y el stock, conservando las unidades
ya vendidas. Las presentaciones que dejan de estar habilitadas se marcan Inactiva
para conservar las referencias de ventas anteriores.

La pantalla de ventas utiliza venta-pantallas.js. ventas.js es un archivo de
compatibilidad sin logica duplicada. Las operaciones IPC se registran en main.js.

Las ventas nuevas conservan el nombre del medicamento impreso en la factura y
la constancia de receta cuando corresponde. Al reimprimir una factura antigua
sin nombre histórico se usa el nombre actual del catálogo.

Pruebas:
- npm test: servicios y conexion entre HTML, puente y controladores.
- npm run test:db: flujo completo en una base temporal aislada de MySQL.
- npm run test:ui: pantallas en ventanas ocultas de Electron.

No ejecutar compras-ui.test.cjs directamente con Node: requiere Electron.

## Instalación de prueba en otra computadora

1. Copiar la carpeta del proyecto o descargar el repositorio en la computadora de prueba.
2. Instalar Node.js con npm y tener acceso a un servidor MySQL. Las comprobaciones
   del proyecto se ejecutaron con Node.js 24 y MySQL 8.0.
3. En PowerShell, abrir la carpeta del proyecto y ejecutar `npm.cmd ci`.
4. Preparar la base. Si la instalación es nueva y el servidor no contiene una
   base `JosueFarma` que debas conservar, importar `JosueFarma.sql` desde
   MySQL Workbench. Si la base ya existe, cerrar FarmaJosué en los equipos
   que la usan y ejecutar `npm.cmd run migrar` una vez para actualizarla.
5. Revisar la configuración de conexión indicada arriba y ejecutar `npm.cmd start`.
   Iniciar sesión con la cuenta de FarmaJosué asignada para la prueba.

## Prueba de aceptación para la entrega

Usar una base de prueba para los pasos que registren compras, lotes o ventas.
Anotar la fecha, el equipo, la versión del proyecto, quién probó cada caso y
el resultado observado.

| Caso | Acción | Resultado esperado |
| --- | --- | --- |
| Acceso por rol | Entrar por separado como Administrador, Cajero y Dispensador. | Cada perfil accede a los módulos asignados. El Cajero tiene Ventas y Facturas. El Dispensador tiene Compras. El Administrador puede gestionar usuarios. |
| Compra e inventario | Registrar una compra con un lote y comprobar sus existencias en el inventario. | Quedan visibles la compra, su lote, las presentaciones habilitadas y las cantidades recibidas. |
| Lote duplicado | Intentar guardar otra compra con el mismo número de lote. | La aplicación informa del duplicado y revierte el intento completo. |
| Venta y factura | Vender una parte del lote anterior y consultar la factura. | El stock baja en la equivalencia vendida. El detalle de la factura muestra el medicamento, la presentación y el precio de la venta. |
| Stock insuficiente | Intentar vender más de la cantidad disponible. | El sistema rechaza la operación y conserva el stock. |
| Reportes | Consultar compras, lotes, ventas y vencimientos para un período con datos. Guardar el PDF de vencimientos y abrirlo. | Los resultados corresponden al período y el PDF muestra la tabla de vencimientos. |
| Cierre de sesión | Cerrar sesión e intentar volver a un módulo desde la navegación. | El sistema solicita iniciar sesión antes de mostrar datos protegidos. |

Cuando la farmacia valide la instalación, registrar quién recibió el sistema,
qué flujo pudo completar y qué observaciones dejó para la entrega.


