ALTER TABLE usuarios
ADD COLUMN google_id varchar(255);

CREATE UNIQUE INDEX uq_usuarios_google_id
ON usuarios (google_id);