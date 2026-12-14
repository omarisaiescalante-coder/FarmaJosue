# Manual de usuario de FarmaJosué

FarmaJosué permite registrar compras, controlar existencias por lote, cobrar ventas y consultar facturas. Esta guía está dirigida al personal de la farmacia. Para instalar o actualizar el sistema, consulta la [guía técnica](ESQUEMA.md).

## Acceso al sistema

1. Abre FarmaJosué e inicia sesión con la cuenta que te asignó la administración.
2. Selecciona un módulo desde el panel principal. Las opciones dependen de tu rol.
3. Usa **Cerrar sesión** al terminar tu turno o antes de entregar el equipo a otra persona.

| Rol | Funciones |
| --- | --- |
| Administrador | Gestionar usuarios y acceder a compras, proveedores, inventario, medicamentos, ventas y facturas. |
| Cajero | Consultar medicamentos, registrar ventas, consultar facturas y revisar reportes de ventas. |
| Dispensador | Consultar medicamentos, registrar compras, gestionar proveedores y revisar los lotes y reportes de compras. |

## Registrar una compra

1. Abre **Compras** y elige el proveedor. Si hace falta registrar uno, abre **Laboratorios y proveedores** y completa su nombre, teléfono y correo.
2. Ingresa la fecha de compra y registra los lotes recibidos. En cada lote, selecciona el medicamento e indica el número de lote, las fechas, la cantidad recibida y el precio de compra.
3. Completa el contenido de los empaques y los precios de las formas que la farmacia habilitará para vender. Usa **Agregar lote** para incorporar más lotes a la misma compra.
4. Revisa el método de pago y la condición de compra. Selecciona **Guardar compra**, revisa el resumen y confirma con **Sí, guardar compra**.
5. Abre **Inventario de Compras** para comprobar que aparece el número de factura asignado. Usa **Inventario de Lotes** para comprobar las existencias recibidas.

## Consultar y corregir un lote

Desde **Compras → Inventario de Lotes**, abre la compra y localiza el lote. Confirma el número de lote antes de editar. Selecciona **Editar**, corrige los campos habilitados, escribe el motivo y selecciona **Guardar cambios**. El sistema recalcula el saldo disponible teniendo en cuenta las unidades ya vendidas.

Si el lote tiene ediciones, selecciona una fecha del historial para consultar el motivo y, cuando esté registrado, el usuario responsable.

## Registrar una venta

1. Abre **Ventas** y busca el medicamento por nombre o código.
2. Revisa el lote, vencimiento, presentación y precio. Pulsa **+** para agregar la presentación y ajusta la cantidad en el carrito.
3. Completa el DNI y los datos de edad cuando correspondan. Si el sistema pide la fecha de nacimiento para comprobar el descuento, consúltala en el documento del cliente. Para medicamentos con receta, confirma que el cliente la presentó antes de continuar.
4. Selecciona el método de pago. Para **Efectivo**, ingresa el monto recibido y revisa el cambio.
5. Pulsa **Guardar venta**, revisa los productos y el total, y selecciona **Continuar**. Si el sistema informa que cambiaron los importes, revisa el carrito actualizado y confirma el nuevo total.
6. En la confirmación de venta, puedes seleccionar **Ver factura** o **Imprimir recibo**.

Para consultar una factura después, entra a **Facturas**, busca por número de factura o DNI y selecciona **Ver factura**. Desde el detalle puedes usar **Imprimir factura**.

## Consultar reportes

| Información | Dónde consultarla |
| --- | --- |
| Compras por período | **Compras → Reportes → Reporte de Compras**. |
| Existencias por lote y medicamentos más vendidos | **Compras → Reportes → Reporte de Lotes**. |
| Totales de venta, descuentos y métodos de pago | **Ventas → Reportes de ventas**. |
| Lotes vencidos y próximos a vencer | **Medicamentos → Reportes**. |

Selecciona el período y pulsa **Consultar**. Si necesitas conservar el reporte, elige **Guardar PDF** y selecciona la carpeta de destino. En Vencimientos puedes usar **Imprimir** o cerrar la ventana para volver al catálogo.

## Administrar usuarios

Con una cuenta de **Administrador**, abre **Usuarios**. Para un alta, completa la identidad, el teléfono, los datos de acceso y el rol. Para editar una cuenta, selecciónala en el directorio. Si la persona ya no debe acceder, cambia su estado a **Inactivo** y guarda.

Para borrar una cuenta sin operaciones vinculadas, pulsa **Eliminar** junto a **Editar** y confirma el nombre de usuario. La eliminación es permanente. La cuenta de la sesión actual está protegida. Si hay historial, utiliza **Inactivo** para bloquear el acceso.

## Resolver errores frecuentes

| Mensaje o situación | Qué revisar |
| --- | --- |
| El número de lote ya existe | Revisa el inventario y verifica si la compra ya se registró. |
| La cantidad excede las existencias | Comprueba el saldo de la presentación en el lote seleccionado y ajusta la cantidad del carrito. |
| Pago insuficiente | Verifica el efectivo entregado y corrige el monto recibido. |
| La aplicación informa un error de MySQL | Comunica el mensaje al responsable técnico. Si el error ocurrió al guardar, comprueba el historial antes de repetir la operación. |


