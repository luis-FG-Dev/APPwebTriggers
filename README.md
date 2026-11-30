# Agenda de actividades diarias

Aplicación web para registrar las actividades del día, con perfiles de **usuario** y **administrador**.
Taller final de Bases de Datos: aplica **restricciones, disparadores y procedimientos almacenados**.

## Tecnologías
Node.js + Express (servidor y MVC) · EJS (vistas) · MySQL en XAMPP · JavaScript · Chart.js · PDFKit · bcrypt

## Requisitos
- [Node.js](https://nodejs.org) (versión LTS)
- [XAMPP](https://www.apachefriends.org) con MySQL encendido

## Instalación
1. Enciende **MySQL** en XAMPP.
2. En `http://localhost/phpmyadmin`, pestaña **Importar**, sube `sql/agenda.sql`.
3. En una terminal dentro de la carpeta del proyecto:
   ```
   npm install
   node seed.js
   npm start
   ```
4. Abre `http://localhost:3000`.

> En Windows, si PowerShell bloquea `npm`, usa **CMD** o ejecuta `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`.

**Administrador:** `admin@agenda.com` / `admin123` · Los usuarios normales se crean desde *Regístrate*.

## Perfiles
| | Usuario | Administrador |
|---|---|---|
| Inicio | Meta diaria, racha, mapa de calor, gráfico y frase del día | Totales de usuarios, actividades y minutos |
| Puede | Crear, editar y borrar **sus** actividades, buscar y filtrar, ver logros, descargar informe PDF | Ver usuarios y actividades, eliminar usuarios, revisar el historial |

## Base de datos
| Concepto | Dónde |
|---|---|
| Restricciones | `NOT NULL`, `UNIQUE` (correo), `PRIMARY KEY`, `FOREIGN KEY`, `CHECK` (duración > 0, categoría, rol), `DEFAULT`, `INDEX` |
| Disparadores | `trg_validar_fecha` (rechaza fechas futuras), `trg_historial_update` y `trg_historial_delete` (historial), `trg_despues_insertar` (historial + logros) |
| Procedimientos | `sp_registrar_actividad`, `sp_resumen_usuario` (gráfico e informe), `sp_revisar_logros` |

## Estructura (MVC)
```
app.js            arranque del servidor
config/           conexión a MySQL
models/           consultas a la base de datos
controllers/      lógica de cada pantalla
routes/           direcciones de la aplicación
middleware/       control de sesión y perfiles
views/            pantallas (EJS)
public/           estilos y scripts del navegador
sql/              agenda.sql (completo) y logros.sql
```

## Funciones
Meta diaria · Racha · Mapa de calor · Logros · Búsqueda y filtros · Frase del día · Modo claro/oscuro · Informe PDF · Formulario con vista previa en vivo
