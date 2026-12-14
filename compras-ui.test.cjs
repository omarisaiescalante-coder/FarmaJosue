// Prueba de interfaz en una ventana invisible de Electron, sin conexión a MySQL.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
    const ventana = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, nodeIntegration: false } });
    try {
        await ventana.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><section id="comprasEncabezado" class="compras-encabezado"></section><form id="recordForm"></form>
            <div id="lotesAgregados"></div><section id="comprasResumen"></section><button id="saveButton"></button><button id="clearButton"></button><button id="backButton"></button>
            <button id="logoutButton"></button><span id="sessionUser"></span><small id="sessionRole"></small><div id="message"></div>
            <div id="tableContainer"></div><div id="lotesSection"></div><div id="lotesTitle"></div><div id="lotesContainer"></div>`));
        const config = require('./compras');
        await ventana.webContents.executeJavaScript(`
            window.farmacia = {
                obtenerSesion: async () => ({ usuario: { id_usuario: 1, nombre: 'Prueba', apellido: 'Usuario', rol: 'Administrador' } }),
                cargarCompras: async () => ({ datos: { config: ${JSON.stringify(config)}, siguienteFactura: 'FAC#230', compras: [], proveedores: [
                    { id_distribuidor: 1, nombre: 'Laboratorio de prueba', telefono: '9999-9999', correo: 'a@example.com' },
                    { id_distribuidor: 2, nombre: 'Laboratorio actualizado', telefono: '8888-8888', correo: 'b@example.com' }
                ],
                    medicamentos: [{ id_medicamento: 1, codigo: 'MED-1', nombre: 'Existente', stock_total: 3, forma_venta: 'Frasco', precio_venta: 10 }] } }),
                registrarMedicamento: async datos => { window.ultimoMedicamento = datos; return { datos: { ...datos, id_medicamento: 2, codigo: datos.codigo || 'MED-2', stock_total: 0 } }; },
                listarProveedores: async () => ({ datos: window.proveedoresPrueba || (await window.farmacia.cargarCompras()).datos.proveedores }),
                guardarProveedor: async datos => {
                    const p = { ...datos, id_distribuidor: Number(datos.id_distribuidor) || 3 };
                    const filas = (await window.farmacia.listarProveedores()).datos;
                    window.proveedoresPrueba = [...filas.filter(f => f.id_distribuidor !== p.id_distribuidor), p];
                    return { datos: p };
                },
                eliminarProveedor: async id => { window.proveedoresPrueba = (await window.farmacia.listarProveedores()).datos.filter(p => p.id_distribuidor !== id); return { datos: { id_distribuidor: id } }; },
                guardarCompra: async datos => { window.ultimaCompra = datos; return { error: 'Error simulado para revisar la recuperación del formulario' }; }
            }; void 0;`);
        await ventana.webContents.executeJavaScript(fs.readFileSync(path.join(__dirname, 'proveedores-ui.js'), 'utf8'));
        await ventana.webContents.executeJavaScript(fs.readFileSync('equivalencias-lote.js', 'utf8'));
        await ventana.webContents.executeJavaScript(fs.readFileSync('fechas-lote.js', 'utf8'));
        await ventana.webContents.executeJavaScript(fs.readFileSync(path.join(__dirname, 'tabla.js'), 'utf8'));
        const resultado = await ventana.webContents.executeJavaScript(`(async () => {
            const assert = (valor, texto) => { if (!valor) throw new Error(texto); };
            await new Promise(resolve => setTimeout(resolve, 20));
            assert(!form.elements.numero_factura && !form.elements.id_usuario, 'Factura y usuario siguen siendo inputs');
            assert(document.getElementById('id_usuario').textContent === 'Prueba Usuario', 'No muestra el nombre autenticado');
            assert(document.getElementById('numero_factura').textContent === 'FAC#230', 'Factura inicial incorrecta');
            const cargarOriginal = window.farmacia.cargarCompras;
            window.farmacia.cargarCompras = async () => {
                const respuesta = await cargarOriginal();
                delete respuesta.datos.siguienteFactura;
                respuesta.datos.compras = [{ id_compra: 229 }];
                return respuesta;
            };
            await cargar();
            assert(document.getElementById('numero_factura').textContent === 'FAC#230', 'Factura vacía con servicio anterior');
            window.farmacia.cargarCompras = cargarOriginal;
            await cargar();
            assert(!form.contains(document.querySelector('.compras-encabezado')), 'Encabezado dentro del formulario');
            assert(form.elements.id_distribuidor.tagName === 'SELECT' && form.elements.id_distribuidor.options.length === 3, 'No carga el selector de proveedores');
            assert(document.querySelector('.compras-encabezado').children.length === 4, 'Encabezado incompleto');
            assert(form.elements.telefono_distribuidor.type === 'hidden' && form.elements.correo_distribuidor.type === 'hidden', 'Contactos visibles');
            form.elements.id_distribuidor.value = 'Laboratorio de prueba';
            form.elements.id_distribuidor.dispatchEvent(new Event('input'));
            assert(form.elements.telefono_distribuidor.value === '9999-9999' && form.elements.correo_distribuidor.value === 'a@example.com', 'No conserva contactos del proveedor');
            assert(document.querySelectorAll('[data-lote]').length === 1, 'No abre el primer lote automáticamente');
            const lote = document.querySelector('[data-lote]');
            const campo = nombre => lote.querySelector('[data-campo="' + nombre + '"]');
            const cambiar = (nombre, valor) => {
                if (nombre === 'modalidad_venta' || nombre.startsWith('precio_compra_')) return;
                if (nombre.startsWith('precio_venta')) {
                    const forma = nombre === 'precio_venta' ? 'Caja' : 'Unidad';
                    let fila = [...lote.querySelectorAll('[data-forma-venta]')].find(f => f.querySelector('select').value === forma);
                    if (!fila) { [...lote.querySelectorAll('button')].find(b => b.textContent.includes('+ Agregar')).click(); fila = [...lote.querySelectorAll('[data-forma-venta]')].at(-1); fila.querySelector('select').value = forma; fila.querySelector('select').dispatchEvent(new Event('change')); }
                    fila.querySelector('input').value = valor; fila.querySelector('[data-equivalencia]').value = forma === 'Caja' ? 1 : (campo('unidades_por_paquete').value || 10); fila.querySelector('[data-equivalencia]').dispatchEvent(new Event('input', {bubbles: true})); return;
                }
                campo(nombre).value = valor; campo(nombre).dispatchEvent(new Event('change'));
            };
            assert(!lote.disabled, 'Lote bloqueado');
            assert([...lote.querySelectorAll('input')].every(i => !i.readOnly), 'Hay campos de lote de solo lectura');
            assert([...campo('tipo_medicamento').options].map(o => o.value).filter(Boolean).join(',') === 'Pastilla,Frasco,Ampolla,Suero', 'Empaques incorrectos');
            campo('nombre_medicamento').value = 'Exis';
            campo('nombre_medicamento').dispatchEvent(new Event('input'));
            const sugerencias = lote.querySelector('.medicamentos-sugerencias');
            assert(sugerencias.matches(':popover-open') && sugerencias.textContent.includes('MED-1'), 'No muestra las sugerencias de medicamentos');
            campo('nombre_medicamento').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
            campo('nombre_medicamento').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
            assert(campo('id_medicamento').value === '1' && !sugerencias.matches(':popover-open'), 'No selecciona la sugerencia con teclado');
            campo('nombre_medicamento').value = 'Exis';
            campo('nombre_medicamento').dispatchEvent(new Event('input'));
            sugerencias.querySelector('button').click();
            assert(campo('nombre_medicamento').value === 'Existente' && campo('id_medicamento').value === '1', 'No selecciona la sugerencia con clic');
            cambiar('nombre_medicamento', 'Existente');
            assert(campo('id_medicamento').value === '1', 'No encuentra medicamento existente');
            assert(campo('laboratorio').value === 'Laboratorio de prueba' && campo('laboratorio').type === 'hidden', 'Laboratorio del lote incorrecto');
            campo('nombre_medicamento').value = 'Nuevo medicamento';
            campo('nombre_medicamento').dispatchEvent(new Event('input'));
            const panel = lote.querySelector('fieldset');
            const modal = lote.querySelector('dialog');
            assert(!modal.open && panel.disabled, 'No muestra confirmación flotante antes del registro');
            const aceptar = sugerencias.querySelector('.medicamento-crear');
            assert(aceptar && sugerencias.matches(':popover-open'), 'No ofrece registrar el medicamento');
            form.elements.id_distribuidor.value = '';
            form.elements.id_distribuidor.dispatchEvent(new Event('input'));
            aceptar.click();
            assert(!modal.open && document.activeElement.id === 'buscarProveedor', 'No permite elegir el proveedor antes de abrir el registro');
            assert(campo('nombre_medicamento').value === 'Nuevo medicamento', 'Pierde el nombre mientras se elige el proveedor');
            const proveedorPendiente = document.getElementById('buscarProveedor');
            proveedorPendiente.value = 'Laboratorio de prueba';
            proveedorPendiente.dispatchEvent(new Event('input'));
            await Promise.resolve();
            assert(modal.open && !panel.hidden && !panel.disabled, 'No reanuda el registro tras elegir el proveedor');
            assert(panel.querySelector('[id$="-nuevo-nombre"]').value === 'Nuevo medicamento', 'No copia el nombre');
            assert(panel.querySelector('[data-laboratorio-medicamento]').type === 'hidden', 'Laboratorio visible en medicamento');
            form.elements.id_distribuidor.value = 'Laboratorio actualizado';
            form.elements.id_distribuidor.dispatchEvent(new Event('input'));
            panel.querySelector('[id$="-nuevo-codigo"]').value = 'FJ-0002';
            panel.querySelector('select').value = 'Sin Receta Medica';
            panel.querySelector('button').click();
            await new Promise(resolve => setTimeout(resolve, 20));
            assert(window.ultimoMedicamento.codigo === 'FJ-0002', 'No envia el codigo del medicamento');
            assert(window.ultimoMedicamento.laboratorio === 'Laboratorio actualizado', 'No hereda laboratorio del encabezado');
            assert(panel.hidden && campo('id_medicamento').value === '2', 'No selecciona medicamento recién registrado');
            cambiar('tipo_medicamento', 'Suero'); cambiar('modalidad_venta', 'Caja y unidad');
            cambiar('numero_lote', 'LOTE-MANUAL'); cambiar('paquetes_por_caja', '10'); cambiar('cantidad', '2');
            cambiar('precio_compra_unidad', '5'); cambiar('precio_venta_unidad', '8'); cambiar('precio_venta', '80'); cambiar('fecha_fabricacion', window.limitesFechasLote().hoy);
            cambiar('fecha_vencimiento', '2099-01-01'); cambiar('precio', '50');
            const buscarProveedor = document.getElementById('buscarProveedor');
            assert(!document.querySelector('.proveedores-flecha, .proveedores-acceso'), 'Muestra controles eliminados del proveedor');
            buscarProveedor.value = 'Farinter Premium'; buscarProveedor.dispatchEvent(new Event('input'));
            assert(buscarProveedor.value === 'Farinter Premium', 'Pierde texto al buscar proveedor');
            assert(!form.reportValidity(), 'Permite comprar con proveedor sin registrar');
            const crearProveedor = [...document.querySelectorAll('#opcionesProveedores button')].find(b => b.textContent === '+ Crear nuevo proveedor');
            assert(crearProveedor, 'No ofrece creación rápida'); crearProveedor.click();
            await new Promise(resolve => setTimeout(resolve, 20));
            const proveedorModal = document.getElementById('proveedoresModal');
            const proveedorForm = document.getElementById('proveedorForm');
            assert(proveedorModal.open && proveedorForm.elements.nombre.value === 'Farinter Premium', 'No precarga nombre en modal');
            proveedorForm.elements.telefono.value = '7777-7777'; proveedorForm.elements.correo.value = 'premium@example.com';
            proveedorForm.dispatchEvent(new Event('submit', { cancelable: true }));
            await new Promise(resolve => setTimeout(resolve, 20));
            assert(proveedorModal.open && form.elements.id_distribuidor.value === 'Farinter Premium', 'No mantiene modal abierto y selecciona proveedor creado');
            assert(!proveedorForm.elements.nombre.value && !proveedorForm.elements.telefono.value && !proveedorForm.elements.correo.value && !proveedorForm.elements.id_distribuidor.value, 'No limpia formulario después de guardar');
            assert(!proveedorModal.querySelector('[data-nuevo]'), 'Sigue mostrando Nuevo proveedor');
            assert(form.elements.telefono_distribuidor.value === '7777-7777', 'No actualiza contactos del proveedor nuevo');
            assert(campo('cantidad').value === '2' && campo('precio').value === '50', 'Crear proveedor pierde datos del lote');
            const filaProveedor = [...proveedorModal.querySelectorAll('tbody tr')].find(f => f.firstChild.textContent === 'Farinter Premium');
            [...filaProveedor.querySelectorAll('button')].find(b => b.textContent === 'Editar').click();
            const cancelarEdicion = proveedorModal.querySelector('[data-cancelar-edicion]');
            assert(!cancelarEdicion.hidden, 'No muestra Cancelar edición');
            proveedorForm.elements.nombre.value = 'Cambio descartado';
            cancelarEdicion.click();
            assert(cancelarEdicion.hidden && !proveedorForm.elements.id_distribuidor.value && !proveedorForm.elements.nombre.value, 'No cancela y limpia la edición');
            assert(form.elements.id_distribuidor.value === 'Farinter Premium', 'Cancelar cambia el proveedor de la compra');
            [...filaProveedor.querySelectorAll('button')].find(b => b.textContent === 'Editar').click();
            proveedorForm.elements.nombre.value = 'Farinter Editado';
            proveedorForm.dispatchEvent(new Event('submit', { cancelable: true })); await new Promise(resolve => setTimeout(resolve, 20));
            assert(form.elements.id_distribuidor.value === 'Farinter Editado', 'No actualiza el proveedor editado en la compra');
            const confirmarAnterior = window.confirm; window.confirm = () => true;
            const filaEditada = [...proveedorModal.querySelectorAll('tbody tr')].find(f => f.firstChild.textContent === 'Farinter Editado');
            [...filaEditada.querySelectorAll('button')].find(b => b.textContent === 'Eliminar').click();
            await new Promise(resolve => setTimeout(resolve, 20)); window.confirm = confirmarAnterior;
            assert(![...form.elements.id_distribuidor.options].some(o => o.value === 'Farinter Editado'), 'Proveedor eliminado sigue en selector');
            proveedorModal.querySelector('[data-cerrar]').click();
            form.elements.id_distribuidor.value = 'Laboratorio actualizado'; form.elements.id_distribuidor.dispatchEvent(new Event('input'));
            actualizarTotales();
            assert([...lote.querySelectorAll('[data-unidades-lote] strong')].at(-1)?.textContent === '20', 'No calcula unidades de sueros');
            assert(form.reportValidity(), 'Formulario no válido con campos completos');
            lote.querySelector('[data-guardar-lote]').click();
            assert(!lote.querySelector('[data-detalle-lote]').hidden, 'Oculta el editor al guardar');
            assert(document.querySelectorAll('[data-lote]').length === 1, 'Crea un bloque adicional');
            assert(!campo('nombre_medicamento').value && !campo('cantidad').value && !campo('precio').value, 'No limpia el editor');
            const resumen = document.querySelector('#lotesAgregados .compras-lote-compacto');
            assert(resumen && resumen.children.length === 2, 'No muestra el resumen compacto');
            assert(resumen.children[0].textContent === 'Nuevo medicamento' && resumen.children[1].textContent === 'LOTE-MANUAL', 'Resumen incorrecto');
            assert(form.elements.total.value === '100.00', 'Pierde el importe del lote a?adido');
            agregarLote();
            const segundo = document.querySelector('[data-lote]');
            assert(segundo === lote, 'A?adir lote duplica el editor');
            const nombreSegundo = segundo.querySelector('[data-campo="nombre_medicamento"]');
            nombreSegundo.value = 'Otro nuevo'; nombreSegundo.dispatchEvent(new Event('input'));
            assert(!segundo.querySelector('dialog').open, 'Interrumpe mientras escribe el nombre');
            nombreSegundo.dispatchEvent(new Event('change'));
            assert(!segundo.querySelector('dialog').open, 'Abre modal automaticamente');
            nombreSegundo.dispatchEvent(new Event('input'));
            segundo.querySelector('.medicamento-crear').click();
            [...segundo.querySelectorAll('dialog button')].find(b => b.textContent === 'Cancelar' && !b.hidden).click();
            assert(!segundo.querySelector('dialog').open && nombreSegundo.value === 'Otro nuevo', 'Cancelar aviso pierde el nombre');
            nombreSegundo.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
            nombreSegundo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
            assert(segundo.querySelector('dialog').open, 'No abre registro en segundo lote');
            [...segundo.querySelectorAll('fieldset button')].find(b => b.textContent === 'Cancelar').click();
            assert(!segundo.querySelector('dialog').open, 'No cierra el registro cancelado');
            segundo.dispatchEvent(new Event('limpiar-lote'));
            assert(!campo('nombre_medicamento').value && form.elements.total.value === '100.00', 'Cancelar altera los lotes guardados');
            const confirmarResumen = async () => {
                await new Promise(r => setTimeout(r, 20));
                const resumen = document.querySelector('.compra-confirmacion');
                assert(resumen && resumen.open, 'Abre resumen antes de guardar');
                assert(resumen.querySelector('tbody').textContent.includes('LOTE-MANUAL') && resumen.querySelector('tfoot').textContent.includes('100.00') || resumen.querySelector('tfoot').textContent.includes('130.00'), 'Resumen de lotes e importe');
                const anterior = window.ultimaCompra;
                const aceptar = resumen.querySelector('[data-aceptar-compra]');
                aceptar.click();
                assert(resumen.textContent.includes('Seguro desea guardar esta compra') && window.ultimaCompra === anterior, 'Pide confirmacion sin guardar todavia');
                aceptar.click();
            };
            // Cancelar el resumen conserva el borrador y no llama al servicio.
            form.dispatchEvent(new Event('submit', {cancelable:true}));
            await new Promise(r => setTimeout(r,20));
            const cancelado = document.querySelector('.compra-confirmacion');
            [...cancelado.querySelectorAll('button')].find(b => b.textContent === 'Volver a editar').click();
            await new Promise(r => setTimeout(r,30));
            assert(!window.ultimaCompra && lotesAgregados.length === 1 && !guardar.disabled, 'Cancelar resumen conserva lotes y no guarda');
            form.dispatchEvent(new Event('submit', { cancelable: true }));
            await confirmarResumen();
            await new Promise(resolve => setTimeout(resolve, 20));
            assert(window.ultimaCompra.lotes[0].numero_lote === 'LOTE-MANUAL' && !window.ultimaCompra.lotes[0].numero_automatico, 'No envía número manual');
            assert(window.ultimaCompra.lotes.length === 1 && window.ultimaCompra.lotes[0].cantidad === '2', 'No env?a los datos conservados');
            assert(document.querySelectorAll('#lotesAgregados .compras-lote-compacto').length === 1 && form.elements.total.value === '100.00', 'Pierde los lotes tras el error');
            assert(!lote.disabled && !campo('cantidad').disabled && !campo('precio').disabled, 'Campos bloqueados tras error');
            assert(panel.disabled && campo('unidades_por_blister').type === 'hidden', 'Campos ocultos activados tras error');
            document.querySelector('#lotesAgregados .compras-lote-compacto').click();
            assert(campo('cantidad').value === '2' && campo('numero_lote').value === 'LOTE-MANUAL', 'No permite editar un lote agregado');
            assert(form.elements.total.value === '100.00', 'Editar cuenta el lote dos veces');
            cambiar('cantidad', '3');
            lote.dispatchEvent(new Event('limpiar-lote'));
            assert(form.elements.total.value === '100.00', 'Cancelar edición altera el lote guardado');
            document.querySelector('#lotesAgregados .compras-lote-compacto').click();
            lote.querySelector('[data-guardar-lote]').click();
            assert(document.querySelectorAll('#lotesAgregados .compras-lote-compacto').length === 1, 'Editar duplica el lote');
            cambiar('nombre_medicamento', 'Existente');
            cambiar('tipo_medicamento', 'Frasco'); cambiar('modalidad_venta', 'Caja'); cambiar('paquetes_por_caja', '10'); cambiar('precio_venta', '20');
            cambiar('cantidad', '3'); cambiar('precio', '10');
            cambiar('fecha_fabricacion', '2099-01-01');
            cambiar('fecha_vencimiento', window.limitesFechasLote().hoy);
            lote.querySelector('[data-guardar-lote]').click();
            const avisosLote = document.querySelector('.compra-avisos-fechas');
            assert(avisosLote?.children.length === 2 && /creación/.test(avisosLote.textContent) &&
                /expiración/.test(avisosLote.textContent), 'Guardar lote muestra ambas validaciones');
            assert(document.querySelectorAll('#lotesAgregados .compras-lote-compacto').length === 1 &&
                campo('fecha_fabricacion').value === '2099-01-01', 'Conserva el editor sin añadir un lote inválido');
            avisosLote.querySelector('button').click();
            assert(avisosLote.children.length === 1, 'Permite cerrar un aviso individualmente');
            form.requestSubmit();
            const avisosFechas = document.querySelector('.compra-avisos-fechas');
            assert(avisosFechas?.children.length === 2 && /creación/.test(avisosFechas.textContent) &&
                /expiración/.test(avisosFechas.textContent), 'Guardar muestra las burbujas de ambas fechas');
            cambiar('fecha_fabricacion', window.limitesFechasLote().hoy); cambiar('fecha_vencimiento', '2099-01-01');
            lote.querySelector('[data-guardar-lote]').click();
            assert(document.querySelectorAll('#lotesAgregados .compras-lote-compacto').length === 2, 'No conserva ambos lotes');
            assert(![...form.querySelectorAll('button')].some(b => /Cancelar lote|A?adir lote/.test(b.textContent)), 'Conserva botones retirados');
            document.querySelectorAll('#lotesAgregados .compras-eliminar-lote')[1].click();
            assert(document.querySelectorAll('#lotesAgregados .compras-lote-compacto').length === 1 && form.elements.total.value === '100.00', 'Eliminar no actualiza la lista y el total');
            cambiar('nombre_medicamento', 'Existente');
            cambiar('tipo_medicamento', 'Frasco'); cambiar('modalidad_venta', 'Caja'); cambiar('paquetes_por_caja', '10'); cambiar('precio_venta', '20');
            cambiar('cantidad', '3'); cambiar('precio', '10');
            cambiar('fecha_fabricacion', window.limitesFechasLote().hoy); cambiar('fecha_vencimiento', '2099-01-01');
            lote.querySelector('[data-guardar-lote]').click();
            assert(form.elements.total.value === '130.00', 'No suma los lotes a?adidos');
            form.dispatchEvent(new Event('submit', { cancelable: true }));
            await confirmarResumen();
            await new Promise(resolve => setTimeout(resolve, 20));
            assert(window.ultimaCompra.lotes.length === 2 && window.ultimaCompra.lotes[1].numero_automatico, 'No conserva la numeraci?n autom?tica');
            window.farmacia.guardarCompra = async datos => ({ datos: { numero_factura: 'FAC#230' } });
            form.dispatchEvent(new Event('submit', { cancelable: true }));
            await confirmarResumen();
            await new Promise(resolve => setTimeout(resolve, 30));
            assert(document.querySelectorAll('#lotesAgregados .compras-lote-compacto').length === 0, 'No limpia los lotes al guardar la compra: ' + document.getElementById('message').textContent + ' | guardar=' + guardar.disabled + ' | invalidos=' + [...form.elements].filter(e => e.willValidate && !e.validity.valid).map(e => e.id + ':' + e.validationMessage).join(','));
            assert(document.querySelectorAll('[data-lote]').length === 1 && form.elements.total.value === '0.00', 'No prepara la siguiente compra');
            return 'Interfaz verificada: escritura, cuatro empaques, blísteres/sobres, alta automática, laboratorio y recuperación tras error.';
        })()`);
        console.log(resultado);
        app.exit(0);
    } catch (error) { console.error(error); app.exit(1); }
});

