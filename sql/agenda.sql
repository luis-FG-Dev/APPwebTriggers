DROP DATABASE IF EXISTS agenda_db;
CREATE DATABASE agenda CHARACTER SET utf8mb4;
USE agenda_bd;

-- RESTRICCIONES: NOT NULL, UNIQUE, PK, FK, CHECK, DEFAULT, INDEX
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
  duracion_min INT NOT NULL,
  CONSTRAINT fk_act_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT ck_duracion CHECK (duracion_min > 0),
  CONSTRAINT ck_categoria CHECK (categoria IN ('estudio','trabajo','deporte','hogar','ocio','otro')),
  INDEX idx_usuario_fecha (usuario_id, fecha)
);

CREATE TABLE historial(
  id INT AUTO_INCREMENT PRIMARY KEY,
  actividad_id INT NOT NULL,
  usuario_id INT NOT NULL,
  accion VARCHAR(10) NOT NULL,
  titulo VARCHAR(100) NOT NULL,
  fecha_cambio TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

DELIMITER $$

-- DISPARADORES
CREATE TRIGGER trg_validar_fecha BEFORE INSERT ON actividades
FOR EACH ROW BEGIN
  IF NEW.fecha > CURDATE() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La fecha no puede ser futura';
  END IF;
END$$

CREATE TRIGGER trg_historial_update AFTER UPDATE ON actividades
FOR EACH ROW BEGIN
  INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
  VALUES (OLD.id, OLD.usuario_id, 'EDITADA', OLD.titulo);
END$$

CREATE TRIGGER trg_historial_delete AFTER DELETE ON actividades
FOR EACH ROW BEGIN
  INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
  VALUES (OLD.id, OLD.usuario_id, 'BORRADA', OLD.titulo);
END$$

-- PROCEDIMIENTOS
CREATE PROCEDURE sp_registrar_actividad(
  IN p_usuario INT, IN p_titulo VARCHAR(100), IN p_desc VARCHAR(255),
  IN p_cat VARCHAR(20), IN p_fecha DATE, IN p_dur INT)
BEGIN
  INSERT INTO actividades(usuario_id, titulo, descripcion, categoria, fecha, duracion_min)
  VALUES (p_usuario, p_titulo, p_desc, p_cat, p_fecha, p_dur);
END$$

CREATE PROCEDURE sp_resumen_usuario(IN p_usuario INT)
BEGIN
  SELECT categoria, COUNT(*) AS total, SUM(duracion_min) AS minutos
  FROM actividades WHERE usuario_id = p_usuario GROUP BY categoria;
END$$

DELIMITER ;

-- ===== LOGROS =====
DROP TABLE IF EXISTS usuario_logros;
DROP TABLE IF EXISTS logros;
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
 (1,'Primer paso','Registraste tu primera actividad','🌱'),
 (2,'Constante','10 actividades registradas','🔥'),
 (3,'Meta cumplida','120 minutos en un solo día','🎯'),
 (4,'Maratonista','1000 minutos en total','🏆'),
 (5,'Explorador','Usaste 4 categorías distintas','🧭');

DROP TRIGGER IF EXISTS trg_despues_insertar;
DROP PROCEDURE IF EXISTS sp_revisar_logros;
DELIMITER $$

-- PROCEDIMIENTO: revisa qué logros ya cumple un usuario
CREATE PROCEDURE sp_revisar_logros(IN p_u INT)
BEGIN
  DECLARE n INT; DECLARE mins INT; DECLARE cats INT; DECLARE dia INT;
  SELECT COUNT(*), COALESCE(SUM(duracion_min),0), COUNT(DISTINCT categoria)
    INTO n, mins, cats FROM actividades WHERE usuario_id = p_u;
  SELECT COALESCE(MAX(t),0) INTO dia
    FROM (SELECT SUM(duracion_min) AS t FROM actividades WHERE usuario_id = p_u GROUP BY fecha) x;
  IF n >= 1 THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 1); END IF;
  IF n >= 10 THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 2); END IF;
  IF dia >= 120 THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 3); END IF;
  IF mins >= 1000 THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 4); END IF;
  IF cats >= 4 THEN INSERT IGNORE INTO usuario_logros(usuario_id, logro_id) VALUES (p_u, 5); END IF;
END$$

-- DISPARADOR: al crear una actividad, anota en el historial y otorga logros
CREATE TRIGGER trg_despues_insertar AFTER INSERT ON actividades
FOR EACH ROW BEGIN
  INSERT INTO historial(actividad_id, usuario_id, accion, titulo)
  VALUES (NEW.id, NEW.usuario_id, 'CREADA', NEW.titulo);
  CALL sp_revisar_logros(NEW.usuario_id);
END$$

DELIMITER ;
