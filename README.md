# Agenda personal

Agenda para **planificar** actividades, organizarlas por hora, marcarlas como completadas y ganar rachas y logros.
Tiene perfiles de **usuario** y **administrador**.
Taller final de Bases de Datos: aplica **restricciones, disparadores y procedimientos almacenados**.

## Tecnologías
Node.js + Express (MVC) · EJS · MySQL/MariaDB en XAMPP · FullCalendar · Chart.js · PDFKit · bcrypt

## Requisitos
- [Node.js](https://nodejs.org) (versión LTS)
- [XAMPP](https://www.apachefriends.org) con MySQL encendido

## Instalación
1. Enciende **MySQL** en XAMPP.
2. En `http://localhost/phpmyadmin`, pestaña **Importar**, sube `sql/agenda_db.sql`
   (crea la base `agenda_db` completa; si ya existía, la reemplaza).
3. Copia `.env.example` como `.env` y completa los datos (clave de sesión y conexión a MySQL).
4. En una terminal dentro de la carpeta del proyecto:
   ```
   npm install
   npm run seed
   npm start
   ```
5. Abre `http://localhost:3000`.

> En Windows, si PowerShell bloquea `npm`, usa **CMD** o ejecuta `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`.

**Administrador:** `admin@agenda.com` / `admin123` · Los usuarios normales se crean desde *Regístrate*.
 
## Funciones
Calendario (mes, semana, día y arrastrar para reprogramar) · Agenda con atrasadas, hoy y próximos días ·
Completar con un clic · Meta diaria, racha y mapa de calor (solo con lo completado) · Logros ·
Prioridades, hora de inicio y actividades recurrentes · Avisos del navegador antes de cada actividad ·
Búsqueda y filtros · Informe PDF filtrable · Modo claro/oscuro

## Base de datos (`sql/agenda_db.sql`)
| Concepto | Dónde se aplica |
|---|---|
| **PRIMARY KEY** | todas las tablas (`usuario_logros` con clave compuesta) |
| **FOREIGN KEY** | `actividades`→`usuarios`, `subtareas`→`actividades`, `usuario_logros`→`usuarios`/`logros` |
| **ON DELETE CASCADE / RESTRICT** | borrar un usuario o una actividad borra lo que depende de ellos; un logro en uso no se puede borrar |
| **UNIQUE** | `usuarios.correo` |
| **NOT NULL / DEFAULT / ENUM** | campos obligatorios; `estado` (pendiente, completada, cancelada) y `prioridad` (baja, media, alta) con valor por defecto |
| **CHECK** | duración > 0, categoría válida, rol válido, acción del historial, subtarea completada 0/1 |
| **INDEX** | búsquedas por usuario, estado y fecha |
| **Procedimientos** | `sp_registrar_actividad` (reglas de estado), `sp_resumen_usuario` (gráfico e informe), `sp_revisar_logros` |
| **Disparadores** | `trg_validar_fecha` (BEFORE INSERT), `trg_validar_fecha_update` (BEFORE UPDATE), `trg_despues_insertar` (AFTER INSERT), `trg_historial_update` y `trg_historial_completada` (AFTER UPDATE), `trg_historial_delete` (AFTER DELETE) |

`historial` no tiene claves foráneas a propósito: es una bitácora que debe conservar el rastro aunque la actividad o el usuario ya no existan.

### Demostración para el taller
`sql/demostracion.sql` prueba cada concepto paso a paso: restricciones que rechazan datos inválidos,
disparadores que auditan y otorgan logros solos, y procedimientos con sus reglas. Se ejecuta bloque por bloque
en phpMyAdmin (instrucciones al inicio del archivo) y al final borra sus propios datos.

## Estructura (MVC)
```
app.js            arranque del servidor
config/           conexión a MySQL (lee .env)
utils/            fechas en America/Bogota
models/           consultas a la base de datos
controllers/      lógica de cada pantalla
routes/           direcciones de la aplicación y de la API JSON
middleware/       sesión, perfiles y manejo de errores
views/            pantallas (EJS)
public/           estilos y scripts del navegador
sql/              agenda_db.sql (oficial) y demostracion.sql
```