DROP DATABASE IF EXISTS agenda_db;
CREATE DATABASE agenda_db CHARACTER SET utf8mb4;
USE agenda_db;

CREATE TABLE usuarios(
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  correo VARCHAR(120) NOT NULL UNIQUE,
  clave VARCHAR(100) NOT NULL,
  rol VARCHAR(10) NOT NULL DEFAULT 'usuario',
  CONSTRAINT ck_rol CHECK (rol IN ('usuario','admin'))
);

CREATE TABLE actividades(
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  titulo VARCHAR(100) NOT NULL,
  descripcion VARCHAR(255) DEFAULT NULL,
  categoria VARCHAR(20) NOT NULL DEFAULT 'otro',
  fecha DATE NOT NULL,
  hora_inicio TIME NULL,
  duracion_min INT NOT NULL,
  estado ENUM('pendiente','completada','cancelada') NOT NULL DEFAULT 'pendiente',
  prioridad ENUM('baja','media','alta') NOT NULL DEFAULT 'media',
  CONSTRAINT fk_act_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT ck_duracion CHECK (duracion_min > 0),
  CONSTRAINT ck_categoria CHECK (categoria IN ('estudio','trabajo','deporte','hogar','ocio','otro')),
  INDEX idx_usuario_fecha (usuario_id, fecha),
  INDEX idx_usuario_estado_fecha (usuario_id, estado, fecha, hora_inicio)
);

CREATE TABLE subtareas(
  id INT AUTO_INCREMENT PRIMARY KEY,
  actividad_id INT NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  completada TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_sub_actividad FOREIGN KEY (actividad_id) REFERENCES actividades(id) ON DELETE CASCADE
);

CREATE TABLE historial(
  id INT AUTO_INCREMENT PRIMARY KEY,
  actividad_id INT NOT NULL,
  usuario_id INT NOT NULL,
  accion VARCHAR(10) NOT NULL,
  titulo VARCHAR(100) NOT NULL,
  fecha_cambio TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE logros(
  id INT PRIMARY KEY,
  nombre VARCHAR(40) NOT NULL,
  descripcion VARCHAR(100) NOT NULL,
  icono VARCHAR(10) NOT NULL
);
CREATE TABLE usuario_logros(
  usuario_id INT NOT NULL,
  logro_id INT NOT NULL,
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id, logro_id),
  CONSTRAINT fk_ul_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_ul_logro FOREIGN KEY (logro_id) REFERENCES logros(id)
);
INSERT INTO logros VALUES
 (1,'Primer paso','Completaste tu primera actividad','🌱'),
 (2,'Constante','10 actividades completadas','🔥'),
 (3,'Meta cumplida','120 minutos completados en un día','🎯'),
 (4,'Maratonista','1000 minutos completados en total','🏆'),
 (5,'Explorador','Usaste 4 categorías distintas','🧭');

-- =====================================================================
--  TRIGGERS Y PROCEDIMIENTOS (versión agenda: solo cuenta lo 'completada')
-- =====================================================================
DROP TRIGGER IF EXISTS trg_validar_fecha;
DROP TRIGGER IF EXISTS trg_validar_fecha_update;
DROP TRIGGER IF EXISTS trg_historial_update;
DROP TRIGGER IF EXISTS trg_historial_completada;
DROP TRIGGER IF EXISTS trg_historial_delete;
DROP TRIGGER IF EXISTS trg_despues_insertar;
DROP PROCEDURE IF EXISTS sp_registrar_actividad;
DROP PROCEDURE IF EXISTS sp_resumen_usuario;
DROP PROCEDURE IF EXISTS sp_revisar_logros;

DELIMITER $$

-- ---------------------------------------------------------------------
-- VALIDACIONES (BEFORE)
-- Antes: "la fecha no puede ser futura" (impedía planificar).
-- Ahora: lo futuro solo puede estar pendiente/cancelada, nunca completada.
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_validar_fecha BEFORE INSERT ON actividades
FOR EACH ROW BEGIN
  IF NEW.estado = 'completada' AND NEW.fecha > CURDATE() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Una actividad futura no puede estar completada';
  END IF;
END$$

CREATE TRIGGER trg_validar_fecha_update BEFORE UPDATE ON actividades
FOR EACH ROW BEGIN
  IF NEW.estado = 'completada' AND NEW.fecha > CURDATE() THEN
    IF OLD.estado <> 'completada' THEN
      -- Se completó por adelantado: cuenta en el día real en que se hizo
      SET NEW.fecha = CURDATE();
    ELSE
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Una actividad completada no puede moverse a una fecha futura';
    END IF;
  END IF;
END$$

-- ---------------------------------------------------------------------
-- AUDITORÍA (AFTER)
-- ---------------------------------------------------------------------
-- EDITADA: cualquier UPDATE que NO sea el paso a 'completada'
CREATE TRIGGER trg_historial_update AFTER UPDATE ON actividades
FOR EACH ROW BEGIN
  IF NOT (OLD.estado <> 'completada' AND NEW.estado = 'completada') THEN
    INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
    VALUES (OLD.id, OLD.usuario_id, 'EDITADA', OLD.titulo);
  END IF;
END$$

-- COMPLETADA: pendiente/cancelada -> completada, y revisa logros al instante
CREATE TRIGGER trg_historial_completada AFTER UPDATE ON actividades
FOR EACH ROW BEGIN
  IF OLD.estado <> 'completada' AND NEW.estado = 'completada' THEN
    INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
    VALUES (NEW.id, NEW.usuario_id, 'COMPLETADA', NEW.titulo);
    CALL sp_revisar_logros(NEW.usuario_id);
  END IF;
END$$

CREATE TRIGGER trg_historial_delete AFTER DELETE ON actividades
FOR EACH ROW BEGIN
  INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
  VALUES (OLD.id, OLD.usuario_id, 'BORRADA', OLD.titulo);
END$$

CREATE TRIGGER trg_despues_insertar AFTER INSERT ON actividades
FOR EACH ROW BEGIN
  INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
  VALUES (NEW.id, NEW.usuario_id, 'CREADA', NEW.titulo);
  CALL sp_revisar_logros(NEW.usuario_id);   -- solo suma si nace 'completada'
END$$

-- ---------------------------------------------------------------------
-- PROCEDIMIENTOS
-- ---------------------------------------------------------------------
-- Regla de estado:
--   * fecha futura                      -> siempre 'pendiente'
--   * hoy/pasada y p_estado='pendiente' -> 'pendiente'
--   * hoy/pasada y p_estado='completada'-> 'completada'
--   * hoy/pasada y p_estado NULL/otro   -> 'completada' (registro retroactivo,
--                                          como funcionaba la app antes)
CREATE PROCEDURE sp_registrar_actividad(
  IN p_usuario INT, IN p_titulo VARCHAR(100), IN p_desc VARCHAR(255),
  IN p_cat VARCHAR(20), IN p_fecha DATE, IN p_hora TIME, IN p_dur INT,
  IN p_estado VARCHAR(10), IN p_prioridad VARCHAR(5))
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

  SELECT LAST_INSERT_ID() AS id;   -- útil para subtareas y recurrencia
END$$

CREATE PROCEDURE sp_resumen_usuario(IN p_usuario INT)
BEGIN
  SELECT categoria, COUNT(*) AS total, SUM(duracion_min) AS minutos
  FROM actividades
  WHERE usuario_id = p_usuario AND estado = 'completada'
  GROUP BY categoria;
END$$

CREATE PROCEDURE sp_revisar_logros(IN p_u INT)
BEGIN
  DECLARE n INT DEFAULT 0;   DECLARE mins INT DEFAULT 0;
  DECLARE cats INT DEFAULT 0; DECLARE dia INT DEFAULT 0;

  SELECT COUNT(*), COALESCE(SUM(duracion_min),0), COUNT(DISTINCT categoria)
    INTO n, mins, cats
    FROM actividades WHERE usuario_id = p_u AND estado = 'completada';

  SELECT COALESCE(MAX(t),0) INTO dia
    FROM (SELECT SUM(duracion_min) AS t FROM actividades
          WHERE usuario_id = p_u AND estado = 'completada' GROUP BY fecha) x;

  IF n    >= 1    THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 1); END IF;
  IF n    >= 10   THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 2); END IF;
  IF dia  >= 120  THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 3); END IF;
  IF mins >= 1000 THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 4); END IF;
  IF cats >= 4    THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 5); END IF;
END$$

DELIMITER ;
