// Interfaz sencilla del módulo. Las consultas y permisos se resuelven en Electron.
// Estado de la pantalla: sesión, formulario, lista y usuario seleccionado.
let sesionActual = null;
const formUsuario = document.getElementById('usuarios-form');
const mensajeUsuarios = document.getElementById('usuarios-mensaje');
let temporizadorGuardado;

function mostrarGuardadoUsuario(aviso = 'Usuario guardado correctamente.') {
    clearTimeout(temporizadorGuardado);
    mensajeUsuarios.textContent = aviso;
    temporizadorGuardado = setTimeout(() => {
        if (mensajeUsuarios.textContent === aviso) mensajeUsuarios.textContent = '';
    }, 5000);
}
let usuariosRegistrados = [];
let usuarioEditado = null;
// Identifica solicitudes vigentes para ignorar respuestas antiguas al recargar o salir.
let versionUsuarios = 0;
// Evita guardar dos veces o cambiar de registro durante un guardado.
let guardandoUsuario = false;

// Inserta los guiones y limita los campos a la cantidad de dígitos permitida.
function formatearNumero(valor, grupos) {
    const digitos = valor.replace(/\D/g, '').slice(0, grupos.reduce((a, b) => a + b, 0));
    let inicio = 0;
    return grupos.map((cantidad) => {
        const parte = digitos.slice(inicio, inicio + cantidad);
        inicio += cantidad;
        return parte;
    }).filter(Boolean).join('-');
}
for (const [nombre, grupos] of [['identidad', [4, 4, 5]], ['telefono', [4, 4]]]) {
    const campo = formUsuario.elements[nombre];
    campo.addEventListener('input', () => {
        const posicion = campo.selectionStart;
        const antes = campo.value.slice(0, posicion).replace(/\D/g, '').length;
        campo.value = formatearNumero(campo.value, grupos);
        let cursor = 0, digitos = 0;
        while (cursor < campo.value.length && digitos < antes) {
            if (/\d/.test(campo.value[cursor])) digitos++;
            cursor++;
        }
        campo.setSelectionRange(cursor, cursor);
    });
}

// Vacía el formulario y vuelve al modo de crear usuario.
function limpiarUsuario() {
    usuarioEditado = null;
    formUsuario.reset();
    formUsuario.elements.contrasena.type = 'text';
    formUsuario.elements.contrasena.required = true;
    document.getElementById('usuario-form-titulo').textContent = 'Nuevo usuario';
}

// Filtra la lista por el texto buscado y vuelve a construir las filas de la tabla.
function dibujarUsuarios() {
    const cuerpo = document.getElementById('usuarios-filas');
    cuerpo.replaceChildren();
    const busqueda = document.getElementById('buscar-usuario').value.trim().toLowerCase();
    document.getElementById('usuarios-total').textContent = usuariosRegistrados.length;
    document.getElementById('usuarios-activos').textContent = usuariosRegistrados.filter(u => u.estado === 'Activo').length;
    document.getElementById('usuarios-inactivos').textContent = usuariosRegistrados.filter(u => u.estado === 'Inactivo').length;
    const visibles = usuariosRegistrados.filter((u) =>
        `${u.nombre} ${u.apellido} ${u.nombre_usuario} ${u.identidad || ''}`
            .toLowerCase()
            .includes(busqueda),
    );
    document.getElementById('usuarios-conteo').textContent = visibles.length + ' de ' + usuariosRegistrados.length + ' cuentas';
    for (const usuario of visibles) {
        // Crea las celdas usando textContent para mostrar los datos como texto.
        const fila = document.createElement('tr');
        for (const valor of [
            usuario.id_usuario,
            `${usuario.nombre} ${usuario.apellido}`,
            usuario.nombre_usuario,
            usuario.rol,
            usuario.estado,
        ]) {
            const celda = document.createElement('td');
            if (valor === usuario.estado || valor === usuario.rol) {
                const insignia = document.createElement('span');
                insignia.className = 'usuario-insignia ' + (valor === usuario.estado ? (usuario.estado === 'Activo' ? 'activo' : 'inactivo') : 'rol');
                insignia.textContent = valor;
                celda.append(insignia);
            } else celda.textContent = valor;
            fila.append(celda);
        }
        const acciones = document.createElement('td');
        const editar = document.createElement('button');
        editar.type = 'button';
        editar.textContent = 'Editar';
        // Carga los datos del registro en el formulario; la contraseña queda vacía.
        editar.addEventListener('click', () => {
            if (guardandoUsuario) return;
            limpiarUsuario();
            usuarioEditado = usuario.id_usuario;
            for (const campo of [
                'nombre',
                'apellido',
                'identidad',
                'telefono',
                'correo',
                'direccion',
                'nombre_usuario',
                'rol',
                'estado',
            ])
                formUsuario.elements[campo].value = usuario[campo] || '';
            formUsuario.elements.contrasena.required = false;
            document.getElementById('usuario-form-titulo').textContent =
                `Editar usuario: ${usuario.nombre_usuario}`;
            mensajeUsuarios.textContent = '';
            formUsuario.elements.nombre.focus();
        });
        const eliminar = document.createElement('button');
        eliminar.type = 'button';
        eliminar.className = 'eliminar-usuario';
        eliminar.textContent = 'Eliminar';
        eliminar.disabled = usuario.id_usuario === sesionActual?.id_usuario;
        eliminar.title = eliminar.disabled ? 'No puedes eliminar tu propia cuenta' : 'Eliminar a ' + usuario.nombre_usuario;
        eliminar.addEventListener('click', () => eliminarCuenta(usuario));
        acciones.append(editar, eliminar);
        fila.append(acciones);
        cuerpo.append(fila);
    }
    // Muestra un aviso cuando no hay registros o coincidencias.
    if (!cuerpo.children.length) {
        const fila = document.createElement('tr');
        const celda = document.createElement('td');
        celda.colSpan = 6;
        celda.className = 'usuarios-vacio';
        celda.textContent = busqueda ? 'No encontramos coincidencias. Prueba con otro nombre o identidad.' : 'Todavía no hay usuarios. Crea la primera cuenta desde el formulario.';
        fila.append(celda);
        cuerpo.append(fila);
    }
}

async function eliminarCuenta(usuario) {
    const dialogo = document.getElementById('confirmar-baja');
    if (guardandoUsuario || dialogo.open) return;
    document.getElementById('baja-nombre').textContent = usuario.nombre + ' ' + usuario.apellido;
    document.getElementById('baja-usuario').textContent = usuario.nombre_usuario;
    dialogo.returnValue = '';
    const cierre = new Promise(resolve => dialogo.addEventListener('close', resolve, { once: true }));
    dialogo.showModal();
    await cierre;
    if (dialogo.returnValue !== 'eliminar') return;
    guardandoUsuario = true;
    const version = versionUsuarios;
    try {
        const resultado = await window.farmacia.eliminarUsuario(usuario.id_usuario);
        if (version !== versionUsuarios) return;
        if (resultado.error) throw new Error(resultado.error);
        if (usuarioEditado === usuario.id_usuario) limpiarUsuario();
        await cargarUsuarios();
        if (!mensajeUsuarios.textContent) mostrarGuardadoUsuario('Usuario eliminado correctamente.');
    } catch (error) {
        if (version === versionUsuarios) mensajeUsuarios.textContent = error.message;
    } finally {
        guardandoUsuario = false;
    }
}

// Pide la lista al proceso principal y presenta los resultados o el error.
async function cargarUsuarios() {
    const version = ++versionUsuarios;
    mensajeUsuarios.textContent = 'Cargando usuarios...';
    try {
        const resultado = await window.farmacia.listarUsuarios();
        if (version !== versionUsuarios) return;
        if (resultado.error) throw new Error(resultado.error);
        usuariosRegistrados = resultado.datos;
        dibujarUsuarios();
        mensajeUsuarios.textContent = '';
    } catch (error) {
        if (version !== versionUsuarios) return;
        usuariosRegistrados = [];
        dibujarUsuarios();
        mensajeUsuarios.textContent = error.message;
    }
}

// Cancela la edición y limpia los campos.
document.getElementById('cancelar-usuario').addEventListener('click', limpiarUsuario);
// Actualiza el filtro a medida que se escribe.
document.getElementById('buscar-usuario').addEventListener('input', dibujarUsuarios);
// Descarta las respuestas pendientes, limpia la vista y cierra la sesión.
document.getElementById('salir').addEventListener('click', async () => {
    ++versionUsuarios;
    usuariosRegistrados = [];
    limpiarUsuario();
    document.getElementById('buscar-usuario').value = '';
    document.getElementById('usuarios-filas').replaceChildren();
    mensajeUsuarios.textContent = '';
    await window.farmacia.cerrarSesion();
    window.location.replace('index.html');
});
// Recoge los campos del formulario y envía un alta o una edición.
formUsuario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (guardandoUsuario || !formUsuario.reportValidity()) return;
    guardandoUsuario = true;
    // FormData convierte los campos con name en datos; un ID nulo indica un alta.
    const datos = Object.fromEntries(new FormData(formUsuario));
    datos.id_usuario = usuarioEditado;
    const version = versionUsuarios;
    // Bloquea los campos durante el guardado para evitar cambios a mitad de la solicitud.
    const controles = [...formUsuario.elements];
    controles.forEach((control) => {
        control.disabled = true;
    });
    mensajeUsuarios.textContent = 'Guardando...';
    try {
        const resultado = await window.farmacia.guardarUsuario(datos);
        if (version !== versionUsuarios) return;
        if (resultado.error) throw new Error(resultado.error);
        // Si editamos nuestra cuenta, actualiza también el nombre de la cabecera.
        if (usuarioEditado === sesionActual.id_usuario) {
            document.getElementById('sesion-nombre').textContent =
                `${datos.nombre.trim()} ${datos.apellido.trim()}`;
        }
        limpiarUsuario();
        await cargarUsuarios();
        if (!mensajeUsuarios.textContent) mostrarGuardadoUsuario();
    } catch (error) {
        if (version === versionUsuarios) mensajeUsuarios.textContent = error.message;
    // Habilita de nuevo los controles tanto si se guardó como si hubo un error.
    } finally {
        guardandoUsuario = false;
        controles.forEach((control) => {
            control.disabled = false;
        });
    }
});

// Comprueba la sesión y el rol antes de mostrar el módulo y cargar sus datos.
async function iniciarUsuarios() {
    try {
        if (!window.farmacia) {
            window.location.replace('index.html');
            return;
        }
        const resultado = await window.farmacia.obtenerSesion();
        if (resultado.error) throw new Error(resultado.error);
        sesionActual = resultado.usuario;
        if (!sesionActual || sesionActual.rol !== 'Administrador') {
            window.location.replace('index.html');
            return;
        }
        document.getElementById('sesion-nombre').textContent =
            sesionActual.nombre + ' ' + sesionActual.apellido;
        document.getElementById('sesion-rol').textContent = sesionActual.rol;
        document.getElementById('sesion-mensaje').hidden = true;
        document.getElementById('pagina-usuarios').hidden = false;
        document.getElementById('usuarios-titulo').focus();
        await cargarUsuarios();
    } catch (error) {
        const mensaje = document.getElementById('sesion-mensaje');
        mensaje.textContent = error.message + ' ';
        const volver = document.createElement('a');
        volver.href = 'index.html';
        volver.textContent = 'Volver al inicio';
        mensaje.append(volver);
    }
}
// Ejecuta la comprobación inicial al abrir usuarios.html.
iniciarUsuarios();

