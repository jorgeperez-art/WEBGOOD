import { z } from "zod";

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");

export const appointmentSchema = z
  .object({
    storeId: z.string().trim().min(1, "Elige una tienda").max(40),
    reason: z.string().trim().min(1, "Elige un motivo").max(120),
    startsAt: z.iso.datetime({ message: "Elige un día y una hora" }),
    endsAt: z.iso.datetime({ message: "Elige un día y una hora" }),
    name: z.string().trim().min(2, "Escribe tu nombre").max(120),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[\d\s-]{6,20}$/, "Escribe un teléfono válido")
      .or(z.literal(""))
      .optional()
      .default(""),
    // Basta con uno de los dos: teléfono o email.
    email: z.email("Escribe un email válido").max(200).or(z.literal("")).optional().default(""),
    notes: z.string().trim().max(1000, "Máximo 1000 caracteres").optional().default(""),
    consent: z.literal("on", { message: "Necesitamos tu consentimiento para gestionar la cita" }),
  })
  .refine((v) => Date.parse(v.endsAt) > Date.parse(v.startsAt), {
    path: ["startsAt"],
    message: "Elige un día y una hora",
  })
  .refine((v) => Boolean(v.phone || v.email), {
    path: ["phone"],
    message: "Escribe un teléfono o un email para poder avisarte",
  });

export type AppointmentForm = z.infer<typeof appointmentSchema>;
export type FieldErrors = Partial<Record<keyof AppointmentForm | "form", string>>;
