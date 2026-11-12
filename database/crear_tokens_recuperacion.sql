CREATE TABLE public.tokens_recuperacion (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  expira_en  timestamptz NOT NULL,
  usado_en   timestamptz,
  creado_en  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tokens_recuperacion_usuario
  ON public.tokens_recuperacion (usuario_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tokens_recuperacion TO cooked_app;