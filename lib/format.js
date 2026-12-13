// İstemci tarafı yardımcıları (Türkiye saati)
export const TZ = "Europe/Istanbul";
const fmt = (o) => new Intl.DateTimeFormat("tr-TR", { timeZone: TZ, ...o });
const tFmt = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dFmt = fmt({ day: "numeric", month: "short" });

export const fmtTime = (ts) => tFmt.format(new Date(ts * 1000));
export const fmtDay = (ts) => dFmt.format(new Date(ts * 1000));
export const todayStr = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export function shiftDate(s, d) {
  const [y, m, dd] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + d)).toISOString().slice(0, 10);
}
export const longDate = (s) =>
  new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(s + "T12:00:00Z")
  );

export function ago(ts) {
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 60) return "az önce";
  if (s < 3600) return Math.floor(s / 60) + " dk önce";
  if (s < 86400) return Math.floor(s / 3600) + " sa önce";
  return Math.floor(s / 86400) + " gün önce";
}

export const nf2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const nf0 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
export const pct = (v) => (v == null ? null : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2).replace(".", ",") + "%");

// WMO hava kodu -> açıklama + ikon
export function wmo(code, isDay = true) {
  if (code === 0) return { label: "Açık", icon: isDay ? "sun" : "moon" };
  if (code === 1) return { label: "Çoğunlukla açık", icon: isDay ? "sun" : "moon" };
  if (code === 2) return { label: "Parçalı bulutlu", icon: "cloud-sun" };
  if (code === 3) return { label: "Kapalı", icon: "cloud" };
  if (code === 45 || code === 48) return { label: "Sisli", icon: "cloud-fog" };
  if (code >= 51 && code <= 57) return { label: "Çiseleme", icon: "cloud-rain" };
  if (code >= 61 && code <= 67) return { label: "Yağmurlu", icon: "cloud-rain" };
  if (code >= 71 && code <= 77) return { label: "Karlı", icon: "cloud-snow" };
  if (code >= 80 && code <= 82) return { label: "Sağanak", icon: "cloud-rain" };
  if (code === 85 || code === 86) return { label: "Kar sağanağı", icon: "cloud-snow" };
  if (code === 95) return { label: "Gök gürültülü fırtına", icon: "cloud-lightning" };
  if (code === 96 || code === 99) return { label: "Dolu ihtimalli fırtına", icon: "cloud-lightning" };
  return { label: "—", icon: "cloud" };
}
