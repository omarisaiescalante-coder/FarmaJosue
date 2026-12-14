param(
    [Parameter(Mandatory)][string]$Ejecutable,
    [Parameter(Mandatory)][string]$Logo
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;

public static class IconoWindows {
    private delegate bool NombreRecurso(IntPtr module, IntPtr type, IntPtr name, IntPtr param);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr LoadLibraryEx(string path, IntPtr file, uint flags);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool FreeLibrary(IntPtr module);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool EnumResourceNames(IntPtr module, IntPtr type, NombreRecurso callback, IntPtr param);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr BeginUpdateResource(string file, bool deleteExisting);
    [DllImport("kernel32.dll", EntryPoint = "UpdateResourceW", SetLastError = true)]
    private static extern bool UpdateResource(IntPtr handle, IntPtr type, IntPtr name, ushort language, byte[] data, uint size);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool EndUpdateResource(IntPtr handle, bool discard);

    public static void Cambiar(string exe, int[] tamanos, byte[][] imagenes) {
        var modulo = LoadLibraryEx(exe, IntPtr.Zero, 2);
        if (modulo == IntPtr.Zero) throw new Win32Exception();
        var nombres = new System.Collections.Generic.List<IntPtr>();
        var textos = new System.Collections.Generic.List<IntPtr>();
        try {
            if (!EnumResourceNames(modulo, (IntPtr)14, (m, t, nombre, p) => {
                if ((nombre.ToInt64() >> 16) != 0) {
                    nombre = Marshal.StringToHGlobalUni(Marshal.PtrToStringUni(nombre));
                    textos.Add(nombre);
                }
                nombres.Add(nombre);
                return true;
            }, IntPtr.Zero)) throw new Win32Exception();
        } finally { FreeLibrary(modulo); }

        try {
            var actualizacion = BeginUpdateResource(exe, false);
            if (actualizacion == IntPtr.Zero) throw new Win32Exception();
            bool descartar = true;
            try {
                using (var grupo = new MemoryStream())
                using (var datos = new BinaryWriter(grupo)) {
                    datos.Write((ushort)0);
                    datos.Write((ushort)1);
                    datos.Write((ushort)tamanos.Length);
                    for (int i = 0; i < tamanos.Length; i++) {
                        ushort id = (ushort)(60000 + i);
                        var png = imagenes[i];
                        if (!UpdateResource(actualizacion, (IntPtr)3, (IntPtr)id, 1033, png, (uint)png.Length))
                            throw new Win32Exception();
                        datos.Write((byte)(tamanos[i] % 256));
                        datos.Write((byte)(tamanos[i] % 256));
                        datos.Write((ushort)0);
                        datos.Write((ushort)1);
                        datos.Write((ushort)32);
                        datos.Write(png.Length);
                        datos.Write(id);
                    }
                    var contenido = grupo.ToArray();
                    foreach (var nombre in nombres) {
                        foreach (ushort idioma in new ushort[] { 0, 1033 }) {
                            if (!UpdateResource(actualizacion, (IntPtr)14, nombre, idioma, contenido, (uint)contenido.Length))
                                throw new Win32Exception();
                        }
                    }
                }
                descartar = false;
            } finally {
                if (!EndUpdateResource(actualizacion, descartar) && !descartar) throw new Win32Exception();
            }
        } finally {
            foreach (var texto in textos) Marshal.FreeHGlobal(texto);
        }
    }
}
'@

$tamanos = @(16, 24, 32, 48, 64, 128, 256)
$imagenes = New-Object 'byte[][]' $tamanos.Length
$origen = [Drawing.Image]::FromFile($Logo)
try {
    for ($i = 0; $i -lt $tamanos.Length; $i++) {
        $lado = $tamanos[$i]
        $escala = $lado / [Math]::Max($origen.Width, $origen.Height)
        $ancho = [int]($origen.Width * $escala)
        $alto = [int]($origen.Height * $escala)
        $mapa = New-Object Drawing.Bitmap $lado, $lado
        $dibujo = [Drawing.Graphics]::FromImage($mapa)
        $memoria = New-Object IO.MemoryStream
        try {
            $dibujo.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $dibujo.DrawImage($origen, [int](($lado - $ancho) / 2), [int](($lado - $alto) / 2), $ancho, $alto)
            $mapa.Save($memoria, [Drawing.Imaging.ImageFormat]::Png)
            $imagenes[$i] = $memoria.ToArray()
        } finally {
            $memoria.Dispose()
            $dibujo.Dispose()
            $mapa.Dispose()
        }
    }
    [IconoWindows]::Cambiar($Ejecutable, $tamanos, $imagenes)
} finally {
    $origen.Dispose()
}

