// Offline prayer-time calculation (PrayTimes.org algorithm).
// Defaults match the previous Aladhan setup: method 1 (Karachi: Fajr 18°, Isha 18°),
// Standard (Shafi) Asr. Returns Date objects (absolute instants).

const PT = (() => {
  const rad = d => d * Math.PI / 180;
  const deg = r => r * 180 / Math.PI;
  const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
  const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(x));
  const atan2 = (y, x) => deg(Math.atan2(y, x)), acot = x => deg(Math.atan(1 / x));
  const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sunPos(jd) {
    const D = jd - 2451545.0;
    const g = fix(357.529 + 0.98560028 * D, 360);
    const q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    const e = 23.439 - 0.00000036 * D;
    const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
  }

  // y, m (1-12), d = calendar date; lat, lng in degrees; asrFactor 1 = Standard, 2 = Hanafi
  function compute(y, m, d, lat, lng, opts = {}) {
    const fajrAngle = opts.fajr ?? 18, ishaAngle = opts.isha ?? 18, asrF = opts.asr ?? 1;
    const jDate = julian(y, m, d) - lng / (15 * 24);

    const midDay = t => fix(12 - sunPos(jDate + t).eqt, 24);
    const angleTime = (angle, t, ccw) => {
      const { decl } = sunPos(jDate + t);
      const T = acos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15;
      return midDay(t) + (ccw ? -T : T);
    };
    const asrTime = (f, t) => {
      const { decl } = sunPos(jDate + t);
      return angleTime(-acot(f + tan(Math.abs(lat - decl))), t);
    };

    // hours, local solar; iterate twice for accuracy
    let h = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
    for (let i = 0; i < 2; i++) {
      const p = k => h[k] / 24;
      h = {
        fajr: angleTime(fajrAngle, p('fajr'), true),
        sunrise: angleTime(0.833, p('sunrise'), true),
        dhuhr: midDay(p('dhuhr')),
        asr: asrTime(asrF, p('asr')),
        sunset: angleTime(0.833, p('sunset')),
        isha: angleTime(ishaAngle, p('isha')),
      };
    }

    const base = Date.UTC(y, m - 1, d);
    const out = {};
    for (const k in h) {
      const utcH = h[k] - lng / 15;                        // hours from 00:00 UTC
      const ms = base + utcH * 3600000;
      out[k] = new Date(ms);                               // exact, no rounding
    }
    return {
      Fajr: out.fajr, Sunrise: out.sunrise, Dhuhr: out.dhuhr,
      Asr: out.asr, Maghrib: out.sunset, Isha: out.isha,
    };
  }

  return { compute };
})();

if (typeof module !== 'undefined') module.exports = PT;
