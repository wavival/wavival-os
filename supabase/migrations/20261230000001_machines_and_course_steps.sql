-- Sales machines and the course methodology as data (docs/domain.md,
-- "Machines" and "The course as data"). A machine is a VSL with its funnel
-- and a face: a partner creator, the owner or an AI avatar. Its checklist is
-- copied from crm.process_steps, the template of the academy's tasks, so a
-- new module lands as rows and reaches every existing machine of its face.

create type crm.face as enum ('creator', 'self', 'avatar');
create type crm.machine_status as enum ('planning', 'building', 'live', 'paused', 'closed');
create type crm.step_status as enum ('pending', 'in_progress', 'done', 'skipped');

create table crm.machines (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  face crm.face not null,
  creator_id uuid references crm.creators (id) on delete restrict,
  collaboration_id uuid references crm.collaborations (id) on delete set null,
  status crm.machine_status not null default 'planning',
  niche text check (niche is null or length(niche) <= 200),
  product text check (product is null or length(product) <= 200),
  activation_on date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (face <> 'creator' or creator_id is not null)
);
create index machines_creator on crm.machines (creator_id);

create trigger machines_updated_at
  before update on crm.machines
  for each row execute function crm.touch_updated_at();

-- The template: one row per task of the course.
create table crm.process_steps (
  id uuid primary key default gen_random_uuid(),
  module smallint not null check (module between 0 and 8),
  module_title text not null,
  position smallint not null,
  key text not null unique check (key ~ '^[a-z0-9_.]+$'),
  title text not null check (length(trim(title)) between 1 and 200),
  description text,
  deliverable text,
  faces crm.face[] not null check (cardinality(faces) > 0),
  source text,
  unique (module, position)
);

-- The checklist of one machine.
create table crm.machine_steps (
  id uuid primary key default gen_random_uuid(),
  machine_id uuid not null references crm.machines (id) on delete cascade,
  step_id uuid not null references crm.process_steps (id) on delete cascade,
  status crm.step_status not null default 'pending',
  deliverable_url text check (deliverable_url is null or deliverable_url ~ '^https?://'),
  notes text,
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (machine_id, step_id)
);
create index machine_steps_machine on crm.machine_steps (machine_id);

create function crm.stamp_machine_step() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.done_at := coalesce(new.done_at, now());
  elsif new.status <> 'done' then
    new.done_at := null;
  end if;
  return new;
end;
$$;

create trigger machine_steps_stamp
  before insert or update on crm.machine_steps
  for each row execute function crm.stamp_machine_step();

-- A new machine gets every step of its face.
create function crm.add_steps_to_machine() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into crm.machine_steps (machine_id, step_id)
  select new.id, s.id from crm.process_steps s where s.faces @> array[new.face]
  on conflict do nothing;
  return new;
end;
$$;

create trigger machines_add_steps
  after insert on crm.machines
  for each row execute function crm.add_steps_to_machine();

-- A new step of the template reaches every existing machine of its faces.
create function crm.add_step_to_machines() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into crm.machine_steps (machine_id, step_id)
  select m.id, new.id from crm.machines m where new.faces @> array[m.face]
  on conflict do nothing;
  return new;
end;
$$;

create trigger process_steps_add_to_machines
  after insert on crm.process_steps
  for each row execute function crm.add_step_to_machines();

-- Owner-only access.
do $$
declare
  t text;
begin
  foreach t in array array['machines', 'process_steps', 'machine_steps'] loop
    execute format('alter table crm.%I enable row level security', t);
    execute format('alter table crm.%I force row level security', t);
    execute format(
      'create policy owner_all on crm.%I for all to authenticated using (crm.is_owner()) with check (crm.is_owner())',
      t);
    execute format('grant select, insert, update, delete on crm.%I to authenticated', t);
  end loop;
end;
$$;

-- Seed: the tasks of the classes the owner has studied. Titles are what the
-- owner reads, so they are in Spanish; keys are stable identifiers.
insert into crm.process_steps (module, module_title, position, key, title, description, deliverable, faces, source) values
  -- Module 2, path 1: the AI avatar.
  (2, 'Elige la cara', 10, 'm2p1.validate_niche', 'Validar que el nicho acepta un presentador de IA',
   'Biblioteca de anuncios de Meta: anuncios activos con presentador de IA hace semanas, VSL que explican un método y producto que se muestra en pantalla.',
   'Dos anuncios con avatar activos en el nicho, guardados como referencia', '{avatar}', 'Módulo 2, camino 1, clase 1'),
  (2, 'Elige la cara', 11, 'm2p1.backing', 'Aprobar el Respaldo en Cerebro',
   'De dónde sale el conocimiento y cómo lo dice el presentador con honestidad: nada en primera persona, sin títulos ni testimonios inventados.',
   'Respaldo aprobado en Cerebro', '{avatar}', 'Módulo 2, camino 1, clase 2'),
  (2, 'Elige la cara', 12, 'm2p1.record_audio', 'Grabar el VSL en audio',
   'Teleprompter, cuarto sin eco, hablarle a una persona, repetir la frase entera, bloques de 2 a 3 minutos. MP3 de la misma duración y menos de 100 MB.',
   'Audio completo del VSL listo para HeyGen', '{avatar}', 'Módulo 2, camino 1, clase 3'),
  (2, 'Elige la cara', 13, 'm2p1.presenter', 'Crear el presentador en HeyGen',
   'Nuevo personaje generado con IA, horizontal, realista, de frente y boca cerrada, con voz en español.',
   'Presentador con cara y voz guardado', '{avatar}', 'Módulo 2, camino 1, clase 4'),
  (2, 'Elige la cara', 14, 'm2p1.generate_clips', 'Generar los clips del VSL con el presentador',
   'AI Studio, subir audio, duplicación de voz, idioma español, clips de 3 a 4 minutos en una sola carpeta.',
   'Carpeta con todos los clips en 1080p', '{avatar}', 'Módulo 2, camino 1, clase 5'),
  (2, 'Elige la cara', 15, 'm2p1.edit_setup', 'Preparar Claude Code, Remotion y Blender',
   'Instalar las tres herramientas y crear la skill de edición del VSL con avatar.',
   'Skill de edición creada', '{avatar}', 'Módulo 2, camino 1, clase 6'),
  (2, 'Elige la cara', 16, 'm2p1.edit_vsl', 'Editar el VSL con Claude',
   'Velocidad 1.1 a 1.15, transcripción corregida, capítulos, escenas 3D, letreros, render y revisión cuadro a cuadro.',
   'VSL editado y revisado', '{avatar}', 'Módulo 2, camino 1, clase 7'),
  (2, 'Elige la cara', 17, 'm2p1.ai_label', 'Declarar la IA en anuncios y en la página',
   'Etiqueta de IA en publicaciones y la línea al pie de la página del VSL.',
   'Línea de IA visible en la página en vivo', '{avatar}', 'Módulo 2, camino 1, clase 8'),
  -- Module 2, path 2: the owner is the face.
  (2, 'Elige la cara', 20, 'm2p2.inventory', 'Inventario de experiencia, resultados y método',
   'Qué sabes, qué viviste y qué puedes mostrar; filtro de 4 preguntas por idea.',
   'Las tres listas y la idea ganadora', '{self}', 'Módulo 2, camino 2, clases 1 y 2'),
  (2, 'Elige la cara', 21, 'm2p2.topic', 'Frase del tema',
   '"Ayudo a [quién] a lograr [qué] gracias a [lo que viví o sé]", publicada en la comunidad.',
   'Frase del tema', '{self}', 'Módulo 2, camino 2, clase 2'),
  (2, 'Elige la cara', 22, 'm2p2.profile', 'Autoridad mínima: perfil',
   'Foto, nombre y tema, descripción de 2 a 3 líneas con prueba y enlace, 3 fijadas, destacadas, mismas señas en todo.',
   'Perfil listo y compartido en la comunidad', '{self}', 'Módulo 2, camino 2, clase 3'),
  (2, 'Elige la cara', 23, 'm2p2.proofs', 'Autoridad mínima: carpeta de pruebas',
   'Tu resultado, resultados de otros con permiso y datos tapados, trayectoria. Todo real y dentro de las reglas de Meta.',
   'Carpeta de pruebas', '{self}', 'Módulo 2, camino 2, clase 3'),
  (2, 'Elige la cara', 24, 'm2p2.camera_plan', 'Plan de 5 días frente a cámara',
   'Del video de 30 segundos para ti a la presentación de 2 a 3 minutos publicada en la comunidad.',
   'Presentación publicada', '{self}', 'Módulo 2, camino 2, clase 4'),
  -- Module 2, path 3: after the creator says yes.
  (2, 'Elige la cara', 30, 'm2p3.agreement', 'Propuesta escrita y acuerdo firmado',
   'Qué hace cada uno, reparto, quién pone la pauta, fechas. Revisado por un abogado antes de firmar.',
   'Acuerdo firmado', '{creator}', 'Módulo 2, camino 3, clase 1 y skill de prospección, paso 9'),
  (2, 'Elige la cara', 31, 'm2p3.proofs', 'Carpeta de pruebas del creador',
   'Resultados propios, testimonios con permiso, trayectoria, títulos. Lo que el VSL y los anuncios van a mostrar.',
   'Carpeta de pruebas del creador', '{creator}', 'Módulo 2, camino 3 y módulo 3, clase 6'),
  -- Module 3: writing the VSL with Cerebro.
  (3, 'Activa Cerebro', 10, 'm3.niche', 'Nicho',
   'Responder las preguntas de Cerebro, elegir entre los 3 nichos el de mayor potencial y más amplio. Checklist: problema urgente por el que ya pagan, ofertas activas, dolores reales, hueco.',
   'Nicho aprobado en Cerebro', '{creator,self,avatar}', 'Módulo 3, clase 1'),
  (3, 'Activa Cerebro', 11, 'm3.audience', 'Público',
   'Avatar concreto con dolores, deseos, lo que ya probó y por qué no funcionó, en sus frases.',
   'Público aprobado en Cerebro', '{creator,self,avatar}', 'Módulo 3, clase 1'),
  (3, 'Activa Cerebro', 12, 'm3.offer_draft', 'Borrador de oferta',
   'Nombre, promesa, precio de arranque y garantía. Tipo de producto: resumen, filet o antídoto.',
   'Borrador de oferta', '{creator,self,avatar}', 'Módulo 3, clase 1'),
  (3, 'Activa Cerebro', 13, 'm3.mechanism', 'Mecanismo único',
   'Causa raíz, por qué falló lo demás, el 1 % que faltaba, nombre, tesis de marketing y enemigo. Iterar hasta que pase el checklist.',
   'Mecanismo aprobado y bloque escrito', '{creator,self,avatar}', 'Módulo 3, clase 2'),
  (3, 'Activa Cerebro', 14, 'm3.story', 'Historia',
   'Responder las 7 preguntas de Cerebro (el creador en audio, el avatar desde el Respaldo) y aprobar las 7 fases.',
   'Guion de la historia aprobado', '{creator,self,avatar}', 'Módulo 3, clase 3'),
  (3, 'Activa Cerebro', 15, 'm3.leads', 'Tres leads',
   'Pedir 3 leads con ángulos distintos, elegir el principal; los 3 se graban y se testean.',
   'Tres leads y el principal elegido', '{creator,self,avatar}', 'Módulo 3, clase 4'),
  (3, 'Activa Cerebro', 16, 'm3.offer', 'Transición y oferta',
   'Precio entre 47 y 97, garantía de 7 días, promesa específica; los 10 pasos del bloque de oferta aprobados.',
   'Oferta aprobada en Cerebro', '{creator,self,avatar}', 'Módulo 3, clase 5'),
  (3, 'Activa Cerebro', 17, 'm3.script', 'Guion completo en un documento',
   'Esqueleto aprobado, lead elegido, guion por bloques pegado en Google Docs: lead, historia, mecanismo, oferta.',
   'Documento del guion', '{creator,self,avatar}', 'Módulo 3, clases 5 y 6'),
  (3, 'Activa Cerebro', 18, 'm3.proofs', 'Pruebas reunidas',
   'Lo que Cerebro marque como falta por demostrar: datos, estudios, fotos, testimonios, tomas de apoyo.',
   'Pruebas reunidas y referenciadas en el guion', '{creator,self,avatar}', 'Módulo 3, clase 6'),
  (3, 'Activa Cerebro', 19, 'm3.review', 'Diagnóstico del VSL',
   'Pasar el guion por el revisor de Cerebro (concreto, corto, claro, simple, firme, con prueba) y aplicar las mejoras.',
   'Primera versión pulida lista para grabar', '{creator,self,avatar}', 'Módulo 3, clase 6');
