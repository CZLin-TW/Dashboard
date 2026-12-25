/** 連續 power=on 在 chart 背景畫一個 fresh 綠色塊。 */
export interface DehumOnSegment {
  startT: number;        // ms
  endT: number;          // ms
}

/** 這個露點（°C）在這個室溫（°C）下等於多少相對濕度（%）。Magnus 公式，常數與
 *  home-butler `homebutler/dehumidifier/rules.py` 的 `humidity_at` 相同，兩邊要一起改。 */
export function humidityAtDewPoint(temperature: number, dewPoint: number): number {
  const A = 17.62, B = 243.12;
  return Math.round(1000 * Math.exp((A * dewPoint) / (B + dewPoint) - (A * temperature) / (B + temperature))) / 10;
}

/** 這個室溫（°C）與相對濕度（%）的露點（°C）；同上，對應 rules.py 的 `dew_point`。 */
export function dewPointOf(temperature: number, humidity: number): number {
  const A = 17.62, B = 243.12;
  const gamma = Math.log(Math.max(humidity, 0.1) / 100) + (A * temperature) / (B + temperature);
  return Math.round((100 * B * gamma) / (A - gamma)) / 100;
}

/** 露點模式的設定（對應 rules.py 的 DewRule）。 */
export interface DewRule {
  dewDay: number;
  dewNight: number | null;   // null：夜間只看濕度上限
  nightStart: number;
  nightEnd: number;
  rhCapDay: number;
  rhCapNight: number;
}

/** start 時起到 end 時前（不含）；start > end 時跨午夜；相等時沒有夜間。同 rules.py 的 `is_night`。 */
export function isNight(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/** 某個時刻的目標濕度（%）：當時段的露點換算成濕度，與當時段的濕度上限取低者；沒有室溫只看上限。同 rules.py 的 `goal`。 */
export function dewTargetHumidity(rule: DewRule, temperature: number | null, hour: number): number {
  const night = isNight(hour, rule.nightStart, rule.nightEnd);
  const dew = night ? rule.dewNight : rule.dewDay;
  const cap = night ? rule.rhCapNight : rule.rhCapDay;
  if (dew == null || temperature == null) return cap;
  return Math.min(humidityAtDewPoint(temperature, dew), cap);
}
