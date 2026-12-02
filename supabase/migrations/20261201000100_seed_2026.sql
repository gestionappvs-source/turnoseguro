-- Datos de referencia 2026.
-- ⚠️ Importes tomados del resumen de Turnozo citado en el briefing. ANTES DE PUBLICAR,
-- verificarlos uno a uno contra el anexo salarial del BOE (convenio 99004615011982,
-- BOE 18/04/2026) y corregir aquí. Cada año se añade una fila nueva; nunca se tocan en código.

insert into public.collective_agreements (id, name, boe_code, valid_from, valid_to)
values ('00000000-0000-4000-a000-000000000001',
        'Convenio colectivo estatal de empresas de seguridad 2026-2030',
        '99004615011982', '2026-01-01', '2030-12-31')
on conflict (id) do nothing;

insert into public.salary_tables (
  agreement_id, year, category, base_monthly, plus_peligrosidad, plus_peligrosidad_armado,
  plus_transporte, plus_vestuario, extra_hour, night_hour, weekend_holiday_hour,
  quinquenio, extra_pay_amount, extra_pay_months, reference_monthly_hours, source
) values (
  '00000000-0000-4000-a000-000000000001', 2026, 'vigilante',
  1161.28, 24.08, 179.90, 137.81, 112.28, 9.98, 1.26, 1.02,
  45.86, 1185.36, '{3,7,12}', 162, 'Turnozo (resumen convenio 2026) — PENDIENTE VERIFICAR EN BOE'
) on conflict (agreement_id, year, category) do nothing;

-- Festivos nacionales 2026. Los autonómicos y locales se cargan aparte
-- (BOE de fiestas laborales 2026 y boletines autonómicos).
insert into public.holidays (date, scope, name) values
  ('2026-01-01', 'nacional', 'Año Nuevo'),
  ('2026-01-06', 'nacional', 'Epifanía del Señor'),
  ('2026-04-03', 'nacional', 'Viernes Santo'),
  ('2026-05-01', 'nacional', 'Fiesta del Trabajo'),
  ('2026-08-15', 'nacional', 'Asunción de la Virgen'),
  ('2026-10-12', 'nacional', 'Fiesta Nacional de España'),
  ('2026-11-01', 'nacional', 'Todos los Santos'),
  ('2026-12-06', 'nacional', 'Día de la Constitución'),
  ('2026-12-08', 'nacional', 'Inmaculada Concepción'),
  ('2026-12-25', 'nacional', 'Natividad del Señor');
