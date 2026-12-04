-- =====================================================================
--  AGENDA PERSONAL  ·  BASE DE DATOS OFICIAL  (agenda_db)
--  Taller final de Bases de Datos
--  Motor: MySQL 8 / MariaDB 10.4+ (XAMPP)  ·  Codificación: utf8mb4
--
--  ATENCIÓN: este script BORRA y vuelve a crear la base agenda_db.
--  Uso:  phpMyAdmin > Importar > sql/agenda_db.sql
--        o:  mysql -u root < sql/agenda_db.sql
--  Después, desde la terminal del proyecto:  npm run seed  (crea el admin)
--
--  CONTENIDO
--    1. Base de datos
--    2. Tablas y RESTRICCIONES
--    3. Datos de catálogo (logros)
--    4. PROCEDIMIENTOS ALMACENADOS
--    5. DISPARADORES (triggers)
--
--  CONCEPTOS DEL TALLER Y DÓNDE SE APLICAN
--  ┌────────────────────┬───────────────────────────────────────────────┐
--  │ RESTRICCIONES      │                                               │
--  │  PRIMARY KEY       │ todas las tablas (usuario_logros: compuesta)  │
--  │  FOREIGN KEY       │ actividades, subtareas, usuario_logros        │
--  │   ON DELETE CASCADE│ borrar usuario/actividad borra lo que cuelga  │
--  │   RESTRICT (defecto)│ un logro en uso no se puede borrar           │
--  │  UNIQUE            │ usuarios.correo                               │
--  │  NOT NULL          │ campos obligatorios de todas las tablas       │
--  │  DEFAULT           │ estado, prioridad, categoria, rol, fechas     │
--  │  CHECK             │ duración, categoría, rol, acción del historial│
--  │  ENUM              │ actividades.estado y actividades.prioridad    │
--  │  INDEX             │ búsquedas por usuario, estado y fecha         │
--  ├────────────────────┼───────────────────────────────────────────────┤
--  │ PROCEDIMIENTOS     │                                               │
--  │  sp_registrar_actividad │ parámetros IN, variables, IF/ELSEIF      │
--  │  sp_resumen_usuario     │ consulta agrupada (gráfico e informe)    │
--  │  sp_revisar_logros      │ SELECT ... INTO, subconsulta, INSERT IGNORE│
--  ├────────────────────┼───────────────────────────────────────────────┤
--  │ DISPARADORES       │                                               │
--  │  BEFORE INSERT     │ trg_validar_fecha                             │
--  │  BEFORE UPDATE     │ trg_validar_fecha_update                      │
--  │  AFTER  INSERT     │ trg_despues_insertar (historial + logros)     │
--  │  AFTER  UPDATE     │ trg_historial_update, trg_historial_completada│
--  │  AFTER  DELETE     │ trg_historial_delete                          │
--  └────────────────────┴───────────────────────────────────────────────┘
-- =====================================================================

SET NAMES utf8mb4;

-- =====================================================================
-- 1. BASE DE DATOS
-- =====================================================================
DROP DATABASE IF EXISTS agenda_db;
CREATE DATABASE agenda_db CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE agenda_db;

-- =====================================================================
-- 2. TABLAS Y RESTRICCIONES
-- =====================================================================

-- ---------------------------------------------------------------------
-- usuarios: quien inicia sesión (la clave se guarda con hash bcrypt)
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id      INT          NOT NULL AUTO_INCREMENT,
  nombre  VARCHAR(80)  NOT NULL,
  correo  VARCHAR(120) NOT NULL,
  clave   VARCHAR(100) NOT NULL,
  rol     VARCHAR(10)  NOT NULL DEFAULT 'usuario',        -- DEFAULT
  CONSTRAINT pk_usuarios        PRIMARY KEY (id),         -- PRIMARY KEY
  CONSTRAINT uq_usuarios_correo UNIQUE (correo),          -- UNIQUE: no hay dos cuentas con el mismo correo
  CONSTRAINT ck_rol             CHECK (rol IN ('usuario','admin'))   -- CHECK
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- actividades: el corazón de la agenda (planeadas, hechas o canceladas)
-- ---------------------------------------------------------------------
CREATE TABLE actividades (
  id            INT          NOT NULL AUTO_INCREMENT,
  usuario_id    INT          NOT NULL,
  titulo        VARCHAR(100) NOT NULL,
  descripcion   VARCHAR(255) DEFAULT NULL,
  categoria     VARCHAR(20)  NOT NULL DEFAULT 'otro',
  fecha         DATE         NOT NULL,
  hora_inicio   TIME         NULL,                                  -- opcional: "todo el día" si es NULL
  duracion_min  INT          NOT NULL,
  estado        ENUM('pendiente','completada','cancelada') NOT NULL DEFAULT 'pendiente',   -- ENUM + DEFAULT
  prioridad     ENUM('baja','media','alta')                NOT NULL DEFAULT 'media',
  CONSTRAINT pk_actividades  PRIMARY KEY (id),
  CONSTRAINT fk_act_usuario  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
                             ON DELETE CASCADE,                     -- borrar al usuario borra sus actividades
  CONSTRAINT ck_duracion     CHECK (duracion_min > 0),
  CONSTRAINT ck_categoria    CHECK (categoria IN ('estudio','trabajo','deporte','hogar','ocio','otro')),
  INDEX idx_usuario_fecha        (usuario_id, fecha),               -- listados por usuario y día
  INDEX idx_usuario_estado_fecha (usuario_id, estado, fecha, hora_inicio)   -- bandeja y calendario
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- subtareas: checklist de cada actividad
-- ---------------------------------------------------------------------
CREATE TABLE subtareas (
  id            INT          NOT NULL AUTO_INCREMENT,
  actividad_id  INT          NOT NULL,
  titulo        VARCHAR(150) NOT NULL,
  completada    TINYINT(1)   NOT NULL DEFAULT 0,
  CONSTRAINT pk_subtareas    PRIMARY KEY (id),
  CONSTRAINT fk_sub_actividad FOREIGN KEY (actividad_id) REFERENCES actividades(id)
                              ON DELETE CASCADE,                    -- borrar la actividad borra su checklist
  CONSTRAINT ck_sub_completada CHECK (completada IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- historial: auditoría escrita SOLO por los disparadores.
-- No lleva FOREIGN KEY a propósito: debe conservar el rastro aunque la
-- actividad o el usuario ya no existan (por ejemplo, la acción BORRADA).
-- ---------------------------------------------------------------------
CREATE TABLE historial (
  id            INT          NOT NULL AUTO_INCREMENT,
  actividad_id  INT          NOT NULL,
  usuario_id    INT          NOT NULL,
  accion        VARCHAR(10)  NOT NULL,
  titulo        VARCHAR(100) NOT NULL,
  fecha_cambio  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_historial PRIMARY KEY (id),
  CONSTRAINT ck_accion    CHECK (accion IN ('CREADA','EDITADA','COMPLETADA','BORRADA'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- logros: catálogo de insignias  /  usuario_logros: cuáles ganó cada quien
-- ---------------------------------------------------------------------
CREATE TABLE logros (
  id           INT          NOT NULL,                  -- se asigna a mano (1 a 5): los procedimientos los referencian
  nombre       VARCHAR(40)  NOT NULL,
  descripcion  VARCHAR(100) NOT NULL,
  icono        VARCHAR(10)  NOT NULL,
  CONSTRAINT pk_logros PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE usuario_logros (
  usuario_id  INT        NOT NULL,
  logro_id    INT        NOT NULL,
  fecha       TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_usuario_logros PRIMARY KEY (usuario_id, logro_id),   -- PK compuesta: un logro se gana una sola vez
  CONSTRAINT fk_ul_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_ul_logro   FOREIGN KEY (logro_id)   REFERENCES logros(id)   -- RESTRICT: un logro en uso no se borra
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- =====================================================================
-- 3. DATOS DE CATÁLOGO (la aplicación los necesita para funcionar)
-- =====================================================================
INSERT INTO logros (id, nombre, descripcion, icono) VALUES
 (1, 'Primer paso',   'Completaste tu primera actividad',    '🌱'),
 (2, 'Constante',     '10 actividades completadas',          '🔥'),
 (3, 'Meta cumplida', '120 minutos completados en un día',   '🎯'),
 (4, 'Maratonista',   '1000 minutos completados en total',   '🏆'),
 (5, 'Explorador',    'Usaste 4 categorías distintas',       '🧭');

-- =====================================================================
-- 4. PROCEDIMIENTOS ALMACENADOS
-- =====================================================================
DELIMITER $$

-- ---------------------------------------------------------------------
-- sp_registrar_actividad
-- Crea una actividad aplicando las reglas de negocio de la agenda:
--   · fecha futura                       -> siempre 'pendiente'
--   · hoy o pasada + p_estado='pendiente'-> 'pendiente'
--   · hoy o pasada, cualquier otro valor -> 'completada' (registro retroactivo)
--   · prioridad inválida                 -> 'media'
-- Devuelve el id creado (sirve para subtareas y actividades recurrentes).
-- Conceptos: parámetros IN, variables locales, IF / ELSEIF / ELSE.
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_registrar_actividad(
  IN p_usuario   INT,
  IN p_titulo    VARCHAR(100),
  IN p_desc      VARCHAR(255),
  IN p_cat       VARCHAR(20),
  IN p_fecha     DATE,
  IN p_hora      TIME,
  IN p_dur       INT,
  IN p_estado    VARCHAR(10),
  IN p_prioridad VARCHAR(5))
BEGIN
  DECLARE v_estado VARCHAR(10);
  DECLARE v_prio   VARCHAR(5);

  IF p_fecha > CURDATE() THEN
    SET v_estado = 'pendiente';
  ELSEIF p_estado = 'pendiente' THEN
    SET v_estado = 'pendiente';
  ELSE
    SET v_estado = 'completada';
  END IF;

  SET v_prio = IF(p_prioridad IN ('baja','media','alta'), p_prioridad, 'media');

  INSERT INTO actividades(usuario_id, titulo, descripcion, categoria, fecha,
                          hora_inicio, duracion_min, estado, prioridad)
  VALUES (p_usuario, p_titulo, p_desc, p_cat, p_fecha,
          p_hora, p_dur, v_estado, v_prio);

  SELECT LAST_INSERT_ID() AS id;
END$$

-- ---------------------------------------------------------------------
-- sp_resumen_usuario
-- Minutos y cantidad de actividades COMPLETADAS por categoría
-- (alimenta el gráfico de la bandeja y el informe PDF).
-- Conceptos: consulta con GROUP BY, COUNT y SUM.
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_resumen_usuario(IN p_usuario INT)
BEGIN
  SELECT categoria, COUNT(*) AS total, SUM(duracion_min) AS minutos
  FROM actividades
  WHERE usuario_id = p_usuario AND estado = 'completada'
  GROUP BY categoria;
END$$

-- ---------------------------------------------------------------------
-- sp_revisar_logros
-- Otorga los logros que el usuario ya merece. Solo cuenta lo COMPLETADO:
-- lo agendado no da logros hasta que se cumple.
--   1 Primer paso  : 1 actividad          4 Maratonista: 1000 min en total
--   2 Constante    : 10 actividades       5 Explorador : 4 categorías distintas
--   3 Meta cumplida: 120 min en un día
-- Conceptos: SELECT ... INTO, subconsulta con GROUP BY, INSERT IGNORE
-- (la PK compuesta de usuario_logros evita otorgar el mismo logro dos veces).
-- ---------------------------------------------------------------------
CREATE PROCEDURE sp_revisar_logros(IN p_u INT)
BEGIN
  DECLARE n    INT DEFAULT 0;
  DECLARE mins INT DEFAULT 0;
  DECLARE cats INT DEFAULT 0;
  DECLARE dia  INT DEFAULT 0;

  SELECT COUNT(*), COALESCE(SUM(duracion_min), 0), COUNT(DISTINCT categoria)
    INTO n, mins, cats
    FROM actividades
   WHERE usuario_id = p_u AND estado = 'completada';

  SELECT COALESCE(MAX(t), 0) INTO dia
    FROM (SELECT SUM(duracion_min) AS t
            FROM actividades
           WHERE usuario_id = p_u AND estado = 'completada'
           GROUP BY fecha) x;

  IF n    >= 1    THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 1); END IF;
  IF n    >= 10   THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 2); END IF;
  IF dia  >= 120  THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 3); END IF;
  IF mins >= 1000 THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 4); END IF;
  IF cats >= 4    THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 5); END IF;
END$$

-- =====================================================================
-- 5. DISPARADORES
-- =====================================================================

-- ---------------------------------------------------------------------
-- BEFORE INSERT · trg_validar_fecha
-- Una actividad no puede nacer 'completada' con fecha futura.
-- (Lo futuro solo se puede planear como pendiente.)
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_validar_fecha BEFORE INSERT ON actividades
FOR EACH ROW
BEGIN
  IF NEW.estado = 'completada' AND NEW.fecha > CURDATE() THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Una actividad futura no puede estar completada';
  END IF;
END$$

-- ---------------------------------------------------------------------
-- BEFORE UPDATE · trg_validar_fecha_update
-- Si una pendiente futura se completa por adelantado, la fecha pasa a hoy
-- (cuenta el día real en que se hizo). Si una ya completada se intenta
-- mover al futuro, se rechaza. Aquí el trigger MODIFICA NEW antes de guardar.
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_validar_fecha_update BEFORE UPDATE ON actividades
FOR EACH ROW
BEGIN
  IF NEW.estado = 'completada' AND NEW.fecha > CURDATE() THEN
    IF OLD.estado <> 'completada' THEN
      SET NEW.fecha = CURDATE();
    ELSE
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Una actividad completada no puede moverse a una fecha futura';
    END IF;
  END IF;
END$$

-- ---------------------------------------------------------------------
-- AFTER INSERT · trg_despues_insertar
-- Auditoría (CREADA) y revisión de logros. Un disparador puede invocar
-- un procedimiento. Solo suma logros si la actividad nace completada.
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_despues_insertar AFTER INSERT ON actividades
FOR EACH ROW
BEGIN
  INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
  VALUES (NEW.id, NEW.usuario_id, 'CREADA', NEW.titulo);
  CALL sp_revisar_logros(NEW.usuario_id);
END$$

-- ---------------------------------------------------------------------
-- AFTER UPDATE · trg_historial_update
-- Auditoría (EDITADA) de cualquier cambio, salvo el paso a 'completada'
-- (ese lo registra el siguiente disparador, para no duplicar filas).
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_historial_update AFTER UPDATE ON actividades
FOR EACH ROW
BEGIN
  IF NOT (OLD.estado <> 'completada' AND NEW.estado = 'completada') THEN
    INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
    VALUES (OLD.id, OLD.usuario_id, 'EDITADA', OLD.titulo);
  END IF;
END$$

-- ---------------------------------------------------------------------
-- AFTER UPDATE · trg_historial_completada
-- Cuando una actividad pasa de pendiente/cancelada a completada:
-- registra COMPLETADA y revisa los logros al instante.
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_historial_completada AFTER UPDATE ON actividades
FOR EACH ROW
BEGIN
  IF OLD.estado <> 'completada' AND NEW.estado = 'completada' THEN
    INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
    VALUES (NEW.id, NEW.usuario_id, 'COMPLETADA', NEW.titulo);
    CALL sp_revisar_logros(NEW.usuario_id);
  END IF;
END$$

-- ---------------------------------------------------------------------
-- AFTER DELETE · trg_historial_delete
-- Deja constancia (BORRADA) de lo que se eliminó. Usa OLD porque la fila
-- ya no existe.
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_historial_delete AFTER DELETE ON actividades
FOR EACH ROW
BEGIN
  INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
  VALUES (OLD.id, OLD.usuario_id, 'BORRADA', OLD.titulo);
END$$

DELIMITER ;
