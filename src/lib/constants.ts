import type { Clinic, SourceType, Status } from "./types";

export const CLINICS: Record<Clinic, { name: string; short: string; phone: string; email: string; address: string; color: string }> = {
  eye: {
    name: "International Eye Hospital",
    short: "Eye",
    phone: "+255 725 829 595",
    email: "info@eye.co.tz",
    address: "Tropical Center, New Bagamoyo Road, near Victoria Bus Stand, Dar es Salaam",
    color: "#c4201a",
  },
  hope: {
    name: "Hope IVF International",
    short: "Hope IVF",
    phone: "+255 725 829 595",
    email: "info@hopeivf.co.tz",
    address: "Tropical Center, New Bagamoyo Road, near Victoria Bus Stand, Dar es Salaam",
    color: "#c70e63",
  },
  icm: {
    name: "International Medical Center",
    short: "ICM",
    phone: "+255 725 913 123",
    email: "info@icm.co.tz",
    address: "Tropical Center, New Bagamoyo Road, near Victoria Bus Stand, Dar es Salaam",
    color: "#303d6b",
  },
};

export const STATUSES: Record<Status, { label: string; doctor: string }> = {
  new: { label: "New", doctor: "Sent to the hospital" },
  contacted: { label: "Contacted", doctor: "The hospital has contacted the patient" },
  arrived: { label: "Arrived", doctor: "The patient has arrived" },
  completed: { label: "Completed", doctor: "The visit is complete" },
  no_show: { label: "Did not come", doctor: "The patient did not come" },
};
export const STATUS_KEYS = Object.keys(STATUSES) as Status[];
export const CLINIC_KEYS = Object.keys(CLINICS) as Clinic[];

export const SOURCES: Record<SourceType, string> = {
  doctor: "Doctor",
  hospital: "Hospital",
  clinic: "Clinic",
  other: "Other",
};

export const SLIP_LINK_DAYS = 90;
