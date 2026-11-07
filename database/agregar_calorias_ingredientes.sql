alter table ingredientes 
add column if not exists kcal_100g NUMERIC(7,2) check (kcal_100g >= 0),
ADD COLUMN IF NOT EXISTS proteinas_100g numeric(7,2) CHECK (proteinas_100g >= 0),
ADD COLUMN IF NOT EXISTS hidratos_100g  numeric(7,2) CHECK (hidratos_100g  >= 0),
ADD COLUMN IF NOT EXISTS azucares_100g  numeric(7,2) CHECK (azucares_100g  >= 0),
ADD COLUMN IF NOT EXISTS grasas_100g    numeric(7,2) CHECK (grasas_100g    >= 0);