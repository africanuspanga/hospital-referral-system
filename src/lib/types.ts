export type Clinic = "eye" | "hope" | "icm";
export type Status = "new" | "contacted" | "arrived" | "completed" | "no_show";
export type SourceType = "doctor" | "hospital" | "clinic" | "other";

export type Profile = {
  id: string;
  role: "doctor" | "staff";
  full_name: string;
  email: string;
  phone: string;
  source_type: SourceType;
  workplace: string;
  specialty: string;
  is_active: boolean;
  created_at: string;
};

export type Service = {
  id: string;
  clinic: Clinic;
  department: string;
  category: string;
  name: string;
  detail: string;
  is_active: boolean;
};

/** What the doctor's picker receives. The hospital is worked out on the server. */
export type PickerService = Pick<Service, "id" | "department" | "category" | "name" | "detail">;

export type Referral = {
  id: string;
  number: number;
  slip_token: string;
  doctor_id: string | null;
  doctor_name: string;
  doctor_phone: string;
  doctor_source_type: SourceType;
  doctor_workplace: string;
  doctor_specialty: string;
  service_id: string | null;
  service_name: string;
  service_department: string;
  clinic: Clinic;
  patient_name: string;
  patient_phone: string;
  patient_gender: "male" | "female";
  patient_address: string;
  concern: string;
  referral_date: string;
  status: Status;
  staff_notes: string;
  seen_at: string | null;
  created_at: string;
};

export type Settings = { invite_code: string; alert_emails: string[]; whatsapp_number: string };

export type FormState = { error?: string; ok?: string; link?: string; values?: Record<string, string> } | null;
