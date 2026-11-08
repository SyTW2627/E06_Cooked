alter table ingredientes 
add column if not exists gramos_por_unidad numeric(7,2) check (gramos_por_unidad > 0);