# FarmaJosué

Aplicación de escritorio para gestionar las compras, el inventario y las ventas de Farmacia Josué. Permite seguir un medicamento desde la recepción de un lote hasta la emisión de la factura y consultar sus existencias y vencimientos.

Proyecto de **Desarrollo de Software (IF-314)** de la Universidad Católica de Honduras, III período académico de 2026.

## Inicio rápido en Windows

Para explorar el sistema sin configurar MySQL, instala Node.js 24 con npm y abre PowerShell. Si ya tienes el código, abre la carpeta que contiene `package.json` y omite los dos primeros comandos.

```powershell
git clone https://github.com/omarisaiescalante-coder/FarmaJosue.git
cd FarmaJosue
npm.cmd ci
npm.cmd run demo
```

La pantalla de inicio muestra los datos de acceso de la demostración. Usa esa cuenta para recorrer los módulos con datos de ejemplo. Los cambios de esta sesión no se guardan en MySQL.

## Funciones principales

| Módulo | Operaciones |
| --- | --- |
| Usuarios | Gestionar cuentas y permisos de Administrador, Cajero y Dispensador. |
| Medicamentos y proveedores | Consultar y actualizar el catálogo y los datos de los distribuidores. |
| Compras | Registrar productos recibidos, lotes, costos, presentaciones y precios de venta. |
| Inventario | Consultar existencias y vencimientos, corregir lotes y revisar el historial de ediciones. |
| Ventas y facturas | Validar existencias y recetas, aplicar descuentos, cobrar y reimprimir facturas. |
| Reportes | Consultar compras, ventas y vencimientos por período y generar documentos PDF. |

Consulta el [manual de usuario](MANUAL-USUARIO.md) para conocer los pasos de cada operación y los permisos por rol.

## Instalación y ejecución con MySQL

El sistema usa Electron, JavaScript, HTML y CSS. El proceso principal se conecta a MySQL mediante `mysql2`. Las versiones de referencia son Node.js 24 y MySQL 8.0. Para ejecutar el código fuente, instala las dependencias con `npm.cmd ci` si todavía no lo has hecho.

### 1. Configurar la conexión

Con el servidor MySQL en funcionamiento, ejecuta estos comandos en PowerShell desde la carpeta del proyecto. Introduce las credenciales de MySQL cuando se soliciten. Conserva la misma ventana para los pasos siguientes.

```powershell
$env:DB_HOST = 'localhost'
$env:DB_PORT = '3306'
$env:DB_NAME = 'JosueFarma'
$credencial = Get-Credential -Message 'Introduce el usuario y la contraseña de MySQL'
$env:DB_USER = $credencial.UserName
$env:DB_PASSWORD = $credencial.GetNetworkCredential().Password
Remove-Variable credencial
```

Ajusta el servidor, el puerto y el nombre según tu instalación. Estas variables se aplican a la sesión actual de PowerShell y a los procesos que inicies desde ella. Mantén las credenciales y los respaldos fuera del repositorio.

### 2. Preparar la base de datos

Elige una sola opción según el estado de la instalación.

**Instalación nueva.** Abre [JosueFarma.sql](JosueFarma.sql) en MySQL Workbench, verifica el servidor seleccionado y ejecuta el archivo completo para crear las tablas y cargar los datos iniciales.

> **Advertencia:** el script elimina y vuelve a crear la base `JosueFarma`, incluso si configuraste otro nombre en `DB_NAME`. Si necesitas conservar datos, usa la migración.

**Actualización de una instalación existente.** Cierra FarmaJosué en todos los equipos y confirma que las variables apuntan a la base correcta. Ejecuta una sola vez por base de datos:

```powershell
npm.cmd run migrar
```

El proceso genera un respaldo SQL en `respaldos/` antes de actualizar la estructura. Consulta la [guía de la base de datos](ESQUEMA.md) para conocer las tablas y el procedimiento de restauración.

### 3. Iniciar el sistema

```powershell
npm.cmd start
```

#### Primer acceso a FarmaJosué

En una instalación nueva con `JosueFarma.sql`, inicia sesión con la cuenta predeterminada de administrador.

- **Usuario:** `admin`
- **Contraseña:** `1234`

**Cambia la contraseña después del primer inicio de sesión.** Estas credenciales son para la aplicación. La conexión a MySQL utiliza `DB_USER` y `DB_PASSWORD`.

## Verificación y pruebas

Ejecuta los comandos desde la raíz del proyecto. Para las pruebas de integración utiliza un servidor MySQL de pruebas separado de los datos de la farmacia.

| Comando | Qué verifica |
| --- | --- |
| `npm.cmd test` | Servicios, cálculos de venta, reportes y conexión entre módulos. |
| `npm.cmd run test:ui` | Pantallas en ventanas ocultas de Electron. |
| `npm.cmd run test:db` | Flujo completo en una base temporal de MySQL. |
| `npm.cmd run test:compras-paquetes` | Registro de compras con distintas formas de empaque. |
| `npm.cmd run test:modalidades` | Modalidades de venta y equivalencias de inventario en MySQL. |

Para comprobar el flujo principal, registra una compra en una base de prueba, verifica las existencias del lote, vende una presentación y consulta la factura. Confirma que el inventario disminuyó en las unidades correspondientes y que la factura conserva el precio cobrado. La [guía técnica](ESQUEMA.md) incluye más casos de aceptación.

## Generar el paquete para Windows

```powershell
npm.cmd run build:windows
```

El comando muestra la ruta del ZIP generado en `dist/`. Extrae la carpeta completa antes de abrir `FarmaJosue.exe`. El paquete incluye Electron y requiere acceso a MySQL. Consulta la [guía de instalación en Windows](ENTREGA-WINDOWS.md) para configurar la conexión permanente y crear el acceso directo.
