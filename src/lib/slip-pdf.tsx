import "server-only";
import path from "node:path";
import { Document, Font, Page, Path, Rect, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { CLINICS, SOURCES } from "./constants";
import { formatDate, formatPhone } from "./format";
import type { Referral } from "./types";

const font = (f: string) => path.join(process.cwd(), "assets/fonts", f);
Font.register({ family: "Jakarta", fonts: [{ src: font("Jakarta-Regular.ttf") }, { src: font("Jakarta-SemiBold.ttf"), fontWeight: 600 }] });
Font.register({ family: "Zilla", src: font("ZillaSlab-SemiBold.ttf") });
Font.registerHyphenationCallback((w) => (w.length > 40 ? (w.match(/.{1,40}/g) ?? [w]) : [w]));

const ink = "#1b2550";
const muted = "#5a6585";
const line = "#e0e4ef";
const s = StyleSheet.create({
  page: { fontFamily: "Jakarta", fontSize: 10.5, color: ink, padding: 32, lineHeight: 1.4 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 15, fontWeight: 600, lineHeight: 1.2 },
  number: { fontFamily: "Zilla", fontSize: 26, lineHeight: 1 },
  label: { fontSize: 8.5, color: muted },
  strong: { fontWeight: 600 },
  service: { backgroundColor: "#f6f7fb", borderRadius: 4, padding: 12, marginBottom: 8 },
  cols: { flexDirection: "row", gap: 20 },
  col: { flex: 1 },
  row: { borderBottomWidth: 0.75, borderBottomColor: line, paddingVertical: 5 },
});

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={s.row}>
    <Text style={s.label}>{label}</Text>
    <Text>{value}</Text>
  </View>
);

export function renderSlip(r: Referral) {
  const c = CLINICS[r.clinic];
  return renderToBuffer(
    <Document title={`Referral ${r.number}`} author="Referral System">
      <Page size="A5" style={s.page}>
        <View style={s.head}>
          <View style={s.brand}>
            <Svg viewBox="0 0 40 40" width={32} height={32}>
              <Rect width={40} height={40} rx={9} fill={ink} />
              <Path d="M14.500 8h7v8.500h-7zM14.500 23.500h7V32h-7zM6 16.500h15.500v7H6z" fill="#fff" />
              <Path d="M21.500 16.500H26V11l9.500 9-9.500 9v-5.500h-4.500z" fill="#e8474c" />
            </Svg>
            <View>
              <Text style={s.title}>Referral form</Text>
              <Text style={s.label}>{formatDate(r.referral_date)}</Text>
            </View>
          </View>
          <Text style={s.number}>{String(r.number)}</Text>
        </View>

        <View style={s.service}>
          <Text style={s.label}>Referred for</Text>
          <Text style={{ fontSize: 13, fontWeight: 600 }}>{r.service_name}</Text>
          <Text style={{ color: muted }}>{r.service_department}</Text>
          <View style={{ marginTop: 8, paddingLeft: 8, borderLeftWidth: 3, borderLeftColor: c.color }}>
            <Text style={s.strong}>{c.name}</Text>
            <Text style={{ fontSize: 9.5 }}>{c.address}</Text>
            <Text style={{ fontSize: 9.5 }}>{`${c.phone}   ${c.email}`}</Text>
          </View>
        </View>

        <View style={s.cols}>
          <View style={s.col}>
            <Row label="Patient" value={r.patient_name} />
            <Row label="Patient phone" value={formatPhone(r.patient_phone)} />
            <Row label="Gender" value={r.patient_gender === "male" ? "Male" : "Female"} />
            {r.patient_address ? <Row label="Address" value={r.patient_address} /> : null}
          </View>
          <View style={s.col}>
            <Row label="Referred by" value={r.doctor_name} />
            <Row label="Referrer phone" value={formatPhone(r.doctor_phone)} />
            <Row label="Referral from" value={SOURCES[r.doctor_source_type] + (r.doctor_workplace ? `, ${r.doctor_workplace}` : "")} />
            {r.doctor_specialty ? <Row label="Specialty" value={r.doctor_specialty} /> : null}
          </View>
        </View>

        <View style={{ marginTop: 12 }}>
          <Text style={s.label}>Area of concern</Text>
          <Text>{r.concern}</Text>
        </View>
      </Page>
    </Document>,
  );
}
