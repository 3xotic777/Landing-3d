-- El panel conserva el control del orden después de esta actualización.
with prioridad(nombre, lugar) as (
  values ('Blanco y negro', 1), ('Personajes', 2), ('Videojuegos', 3),
         ('Dragones', 4), ('Llaveritos', 5)
), orden as (
  select s.id, row_number() over (
    order by p.lugar nulls last, s.position, s.name, s.id
  )::integer as posicion
  from public.catalog_sections s
  left join prioridad p on p.nombre = s.name
)
update public.catalog_sections s
set position = o.posicion
from orden o
where s.id = o.id and s.position <> o.posicion;
