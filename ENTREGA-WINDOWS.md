# FarmaJosué para Windows

1. Extrae todo el ZIP a una carpeta fija de la computadora del cliente.
2. Abre MySQL Workbench y confirma que puedes conectarte a MySQL. En una instalación nueva, abre y ejecuta `JosueFarma.sql` desde Workbench. Este archivo elimina y recrea la base `JosueFarma`. Si ya hay datos, respáldalos y aplica la migración desde el proyecto fuente si el esquema necesita actualizarse.
3. En la sesión de Windows que usará la aplicación, busca **Editar las variables de entorno de esta cuenta** en Inicio. Crea las variables de usuario `DB_USER` y `DB_PASSWORD` con los datos de la cuenta MySQL de la aplicación. Si tu configuración difiere de `localhost`, puerto `3306` o base `JosueFarma`, configura también `DB_HOST`, `DB_PORT` o `DB_NAME` según corresponda. Cierra y vuelve a iniciar sesión en Windows para que el escritorio tome los valores.
4. Abre `FarmaJosue.exe`. Ejecuta `Crear acceso directo.cmd` desde la carpeta definitiva para agregar **Farmacia Josue**, con su logo, al menú Inicio y al escritorio. Conserva la carpeta extraída completa.
5. Entra con una cuenta de FarmaJosué y verifica el acceso al inventario con Workbench cerrado. Antes de empezar a operar, prueba compras, ventas e impresión en una base de prueba.

El programa incluye Electron y funciona sin instalar Node.js en la PC del cliente. Requiere una conexión al servidor MySQL. Consulta `MANUAL-USUARIO.md` para el uso diario.

Para volver a generar el ZIP desde el código fuente, instala las dependencias con `npm.cmd ci` y ejecuta `npm.cmd run build:windows`. El comando indica la ruta del ZIP generado dentro de `dist`.


