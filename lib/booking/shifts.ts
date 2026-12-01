/**
 * Turnos de la agenda de goodview-erp (tabla `agenda_shifts`, Configuración →
 * Agenda → Turnos del mes). Misma regla que la app: si hay algún turno
 * guardado, solo hay citas cuando hay un óptico de turno, y a la vez tantas
 * citas como ópticos de turno. Copia de lib/agenda/shifts.ts de la app.
 */
export type Shift = { staff_id: string; start: string; end: string };
export type Busy = { start: string; end: string; optometrist_id?: string | null };

const hm = (t: unknown) => String(t ?? "").slice(0, 5);

/**
 * Ópticos de turno que siguen libres de `start` a `end` ("HH:MM"). Las citas
 * asignadas a un óptico de turno lo ocupan a él; las demás ocupan a cualquiera.
 */
export function freeStaff(shifts: Shift[], busy: Busy[], start: string, end: string): string[] {
  const onDuty = [...new Set(shifts.filter((s) => s.start <= start && end <= s.end).map((s) => s.staff_id))];
  const overlapping = busy.filter((b) => hm(b.start) < end && start < hm(b.end));
  const taken = new Set(
    overlapping.map((b) => b.optometrist_id).filter((id): id is string => !!id && onDuty.includes(id)),
  );
  const others = overlapping.filter((b) => !b.optometrist_id || !onDuty.includes(b.optometrist_id)).length;
  const free = onDuty.filter((id) => !taken.has(id));
  return free.length > others ? free.slice(others) : [];
}
