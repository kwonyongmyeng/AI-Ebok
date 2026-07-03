/* =====================================================================
 * manseryeok.js — 만세력 핵심 엔진
 * - 천문 계산(태양 황경, 신월) 기반 24절기·음력 산출
 * - 60갑자 일진, 사주 네 기둥(년/월/일/시) 계산
 * - 한국 표준시 변천(UTC+8:30 시기, 서머타임) 자동 보정
 * 지원 범위: 1900년 ~ 2100년 (음력/절기)
 * ===================================================================== */
(function (global) {
  'use strict';

  var D2R = Math.PI / 180;

  /* ---------------- 기본 상수 ---------------- */
  var STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var STEMS_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  // 오행 인덱스: 0목 1화 2토 3금 4수
  var STEM_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var STEM_YANG = [true, false, true, false, true, false, true, false, true, false];

  var BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var BRANCHES_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCH_ELEM = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var BRANCH_YANG = [true, false, true, false, true, false, true, false, true, false, true, false];
  var BRANCH_ANIMAL = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];

  // 지장간 [여기, 중기, 본기] (천간 인덱스, 중기 없으면 생략)
  var JIJANGGAN = [
    [8, 9],        // 자: 임 계
    [9, 7, 5],     // 축: 계 신 기
    [4, 2, 0],     // 인: 무 병 갑
    [0, 1],        // 묘: 갑 을
    [1, 9, 4],     // 진: 을 계 무
    [4, 6, 2],     // 사: 무 경 병
    [2, 5, 3],     // 오: 병 기 정
    [3, 1, 5],     // 미: 정 을 기
    [4, 8, 6],     // 신: 무 임 경
    [6, 7],        // 유: 경 신
    [7, 3, 4],     // 술: 신 정 무
    [4, 0, 8]      // 해: 무 갑 임
  ];

  var ELEM_KO = ['목', '화', '토', '금', '수'];
  var ELEM_HANJA = ['木', '火', '土', '金', '水'];

  // 24절기: 소한(황경285°)부터 황경 15°씩. 홀수 번째(입춘,경칩,...)가 절(節) = 월 경계
  var TERM_NAMES = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우',
    '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서',
    '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];
  var TERM_LAMBDA = [285, 300, 315, 330, 345, 0, 15, 30, 45, 60, 75, 90,
    105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270];
  // 연중 대략적 날짜(탐색 초기값): [월, 일]
  var TERM_APPROX = [[1, 5], [1, 20], [2, 4], [2, 19], [3, 6], [3, 21], [4, 5], [4, 20],
    [5, 6], [5, 21], [6, 6], [6, 21], [7, 7], [7, 23], [8, 8], [8, 23],
    [9, 8], [9, 23], [10, 8], [10, 23], [11, 7], [11, 22], [12, 7], [12, 22]];

  /* ---------------- 율리우스일 변환 ---------------- */
  function jdFromCivil(y, m, d, hourFloat) {
    // 그레고리력 기준. hourFloat: 0~24 (해당 지방시가 아닌, 호출자가 정의한 시각)
    if (hourFloat === undefined) hourFloat = 0;
    var a = Math.floor((14 - m) / 12);
    var yy = y + 4800 - a;
    var mm = m + 12 * a - 3;
    var jdn = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4)
      - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
    return jdn + (hourFloat - 12) / 24;
  }

  function jdnFromCivil(y, m, d) { // 정오 기준 정수 JDN
    return Math.round(jdFromCivil(y, m, d, 12));
  }

  function civilFromJdn(jdn) {
    var a = jdn + 32044;
    var b = Math.floor((4 * a + 3) / 146097);
    var c = a - Math.floor(146097 * b / 4);
    var d = Math.floor((4 * c + 3) / 1461);
    var e = c - Math.floor(1461 * d / 4);
    var m = Math.floor((5 * e + 2) / 153);
    return {
      y: 100 * b + d - 4800 + Math.floor(m / 10),
      m: m + 3 - 12 * Math.floor(m / 10),
      d: e - Math.floor((153 * m + 2) / 5) + 1
    };
  }

  function civilFromJd(jd) { // jd(연속값) → {y,m,d,hh,mi}
    var z = jd + 0.5;
    var jdn = Math.floor(z);
    var frac = z - jdn;
    var date = civilFromJdn(jdn);
    var totalMin = Math.round(frac * 1440);
    if (totalMin >= 1440) { totalMin -= 1440; date = civilFromJdn(jdn + 1); }
    date.hh = Math.floor(totalMin / 60);
    date.mi = totalMin % 60;
    return date;
  }

  function weekdayOfJdn(jdn) { return (jdn + 1) % 7; } // 0=일요일

  /* ---------------- ΔT (TT-UT) 추정 ---------------- */
  var DELTA_T_TABLE = [
    [1880, -5.4], [1890, -5.9], [1900, -2.8], [1910, 10.4], [1920, 21.2],
    [1930, 24.0], [1940, 24.3], [1950, 29.1], [1960, 33.1], [1970, 40.2],
    [1980, 50.5], [1990, 56.9], [2000, 63.8], [2010, 66.1], [2020, 69.4],
    [2030, 72.0], [2050, 80.0], [2100, 105.0], [2150, 130.0]
  ];
  function deltaTSeconds(year) {
    var t = DELTA_T_TABLE;
    if (year <= t[0][0]) return t[0][1];
    if (year >= t[t.length - 1][0]) return t[t.length - 1][1];
    for (var i = 0; i < t.length - 1; i++) {
      if (year >= t[i][0] && year <= t[i + 1][0]) {
        var f = (year - t[i][0]) / (t[i + 1][0] - t[i][0]);
        return t[i][1] + f * (t[i + 1][1] - t[i][1]);
      }
    }
    return 69;
  }

  /* ---------------- 태양 시황경 (Meeus 저정밀, 오차 ≈ 0.001°) ---------------- */
  function sunApparentLongitude(jdTT) {
    var T = (jdTT - 2451545.0) / 36525.0;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var Mr = M * D2R;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr)
      + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
      + 0.000289 * Math.sin(3 * Mr);
    var trueLong = L0 + C;
    // 달·금성·목성 섭동 및 장주기 보정 (Newcomb, 기점 J1900)
    var Tn = (jdTT - 2415020.0) / 36525.0;
    var A = (153.23 + 22518.7541 * Tn) * D2R;
    var B = (216.57 + 45037.5082 * Tn) * D2R;
    var Cc = (312.69 + 32964.3577 * Tn) * D2R;
    var Dd = (350.74 + 445267.1142 * Tn - 0.00144 * Tn * Tn) * D2R;
    var Ee = (231.19 + 20.20 * Tn) * D2R;
    trueLong += 0.00134 * Math.cos(A) + 0.00154 * Math.cos(B) + 0.00200 * Math.cos(Cc)
      + 0.00179 * Math.sin(Dd) + 0.00178 * Math.sin(Ee);
    var omega = (125.04 - 1934.136 * T) * D2R;
    var lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega);
    lambda = lambda % 360;
    if (lambda < 0) lambda += 360;
    return lambda;
  }

  function angleDiff(target, current) { // (-180,180]
    var d = (target - current) % 360;
    if (d <= -180) d += 360;
    if (d > 180) d -= 360;
    return d;
  }

  // 태양 황경이 targetDeg가 되는 순간(JD, UT) — 뉴턴 반복
  function findSolarTermJdUt(targetDeg, approxJdUt) {
    var jd = approxJdUt;
    for (var i = 0; i < 8; i++) {
      var y = civilFromJd(jd).y;
      var dt = deltaTSeconds(y) / 86400;
      var lam = sunApparentLongitude(jd + dt);
      var diff = angleDiff(targetDeg, lam);
      if (Math.abs(diff) < 1e-7) break;
      jd += diff / 0.98564736; // 태양 평균 운동 °/일
    }
    return jd;
  }

  var termCache = {};
  // 해당 연도의 24절기 [{name, lambda, jdUt, isJeol, kst:{...}}] (소한→동지 순)
  function solarTermsOfYear(y) {
    if (termCache[y]) return termCache[y];
    var out = [];
    for (var i = 0; i < 24; i++) {
      var approx = jdFromCivil(y, TERM_APPROX[i][0], TERM_APPROX[i][1], 12) - 9 / 24;
      var jdUt = findSolarTermJdUt(TERM_LAMBDA[i], approx);
      out.push({
        name: TERM_NAMES[i],
        lambda: TERM_LAMBDA[i],
        jdUt: jdUt,
        isJeol: (i % 2 === 0),
        kst: civilFromJd(jdUt + 9 / 24)
      });
    }
    termCache[y] = out;
    return out;
  }

  /* ---------------- 한국 시간대 변천 ----------------
   * 1908-04-01 ~ 1911-12-31 : UTC+8:30
   * 1912-01-01 ~ 1954-03-20 : UTC+9
   * 1954-03-21 ~ 1961-08-09 : UTC+8:30
   * 1961-08-10 ~            : UTC+9
   * 1908-04-01 이전         : 서울 지방평균시(UTC+8:28) 근사
   * 서머타임(+1h) 시행 기간 포함                          */
  var DST_RANGES = [ // [시작 y,m,d , 끝 y,m,d] (끝 날짜 포함, 자정 경계 근사)
    [1948, 6, 1, 1948, 9, 12], [1949, 4, 3, 1949, 9, 10], [1950, 4, 1, 1950, 9, 9],
    [1951, 5, 6, 1951, 9, 8], [1955, 5, 5, 1955, 9, 8], [1956, 5, 20, 1956, 9, 29],
    [1957, 5, 5, 1957, 9, 21], [1958, 5, 4, 1958, 9, 20], [1959, 5, 3, 1959, 9, 19],
    [1960, 5, 1, 1960, 9, 17], [1987, 5, 10, 1987, 10, 10], [1988, 5, 8, 1988, 10, 8]
  ];

  function dateKey(y, m, d) { return y * 10000 + m * 100 + d; }

  function koreaOffsetMinutes(y, m, d, applyDst) {
    var k = dateKey(y, m, d);
    var base;
    if (k < dateKey(1908, 4, 1)) base = 508;       // LMT 근사 (8h28m)
    else if (k < dateKey(1912, 1, 1)) base = 510;  // +8:30
    else if (k < dateKey(1954, 3, 21)) base = 540; // +9
    else if (k < dateKey(1961, 8, 10)) base = 510; // +8:30
    else base = 540;
    if (applyDst !== false) {
      for (var i = 0; i < DST_RANGES.length; i++) {
        var r = DST_RANGES[i];
        if (k >= dateKey(r[0], r[1], r[2]) && k <= dateKey(r[3], r[4], r[5])) {
          base += 60;
          break;
        }
      }
    }
    return base;
  }

  // 출생 벽시계 시각(당시 한국 표준시) → JD(UT)
  function wallClockToJdUt(y, m, d, hh, mi, applyDst) {
    var off = koreaOffsetMinutes(y, m, d, applyDst);
    return jdFromCivil(y, m, d, hh + mi / 60) - off / 1440;
  }

  /* ---------------- 60갑자 ---------------- */
  function ganzhiName(idx) {
    return {
      idx: idx,
      stem: idx % 10,
      branch: idx % 12,
      ko: STEMS_KO[idx % 10] + BRANCHES_KO[idx % 12],
      hanja: STEMS_HANJA[idx % 10] + BRANCHES_HANJA[idx % 12]
    };
  }

  // 일진: 그레고리력 날짜 → 60갑자 인덱스 (검증 기준: 1949-10-01 = 갑자일)
  function dayGanzhiIndex(y, m, d) {
    var jdn = jdnFromCivil(y, m, d);
    return ((jdn + 49) % 60 + 60) % 60;
  }

  /* ---------------- 신월(합삭) 시각 — Meeus 49장 축약 ---------------- */
  function newMoonJdUt(k) {
    var T = k / 1236.85;
    var T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2
      - 0.000000150 * T3 + 0.00000000073 * T4;
    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var M = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * D2R;
    var Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * D2R;
    var F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * D2R;
    var Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * D2R;
    var corr =
      -0.40720 * Math.sin(Mp)
      + 0.17241 * E * Math.sin(M)
      + 0.01608 * Math.sin(2 * Mp)
      + 0.01039 * Math.sin(2 * F)
      + 0.00739 * E * Math.sin(Mp - M)
      - 0.00514 * E * Math.sin(Mp + M)
      + 0.00208 * E * E * Math.sin(2 * M)
      - 0.00111 * Math.sin(Mp - 2 * F)
      - 0.00057 * Math.sin(Mp + 2 * F)
      + 0.00056 * E * Math.sin(2 * Mp + M)
      - 0.00042 * Math.sin(3 * Mp)
      + 0.00042 * E * Math.sin(M + 2 * F)
      + 0.00038 * E * Math.sin(M - 2 * F)
      - 0.00024 * E * Math.sin(2 * Mp - M)
      - 0.00017 * Math.sin(Om)
      - 0.00007 * Math.sin(Mp + 2 * M)
      + 0.00004 * Math.sin(2 * Mp - 2 * F)
      + 0.00004 * Math.sin(3 * M)
      + 0.00003 * Math.sin(Mp + M - 2 * F)
      + 0.00003 * Math.sin(2 * Mp + 2 * F)
      - 0.00003 * Math.sin(Mp + M + 2 * F)
      + 0.00003 * Math.sin(Mp - M + 2 * F)
      - 0.00002 * Math.sin(Mp - M - 2 * F)
      - 0.00002 * Math.sin(3 * Mp + M)
      + 0.00002 * Math.sin(4 * Mp);
    // 행성 섭동 A항(주요 3개만; 나머지는 ±30초 이내)
    var A1 = (299.77 + 0.107408 * k - 0.009173 * T2) * D2R;
    var A2 = (251.88 + 0.016321 * k) * D2R;
    var A3 = (251.83 + 26.651886 * k) * D2R;
    var addl = 0.000325 * Math.sin(A1) + 0.000165 * Math.sin(A2) + 0.000164 * Math.sin(A3);
    var jdeCorr = jde + corr + addl;
    var y = civilFromJd(jdeCorr).y;
    return jdeCorr - deltaTSeconds(y) / 86400; // TT → UT
  }

  /* ---------------- 음력 (KST +9 자정 기준, 무중치윤법) ---------------- */
  function kstDateNumOfJdUt(jdUt) { // 해당 순간의 KST 날짜(JDN)
    return Math.floor(jdUt + 9 / 24 + 0.5);
  }

  function winterSolsticeJdUt(y) {
    var terms = solarTermsOfYear(y);
    return terms[23].jdUt; // 동지
  }

  // 동지가 든 삭망월(음력 11월)의 초하루 KST 날짜번호
  function m11StartDateNum(wsYear) {
    var ws = winterSolsticeJdUt(wsYear);
    var wsDate = kstDateNumOfJdUt(ws);
    var k = Math.floor((ws - 2451550.09766) / 29.530588861);
    // ws 이전(포함) 가장 가까운 초하루 탐색
    var kk = k + 2;
    while (kstDateNumOfJdUt(newMoonJdUt(kk)) > wsDate) kk--;
    return { dateNum: kstDateNumOfJdUt(newMoonJdUt(kk)), k: kk };
  }

  var suiCache = {};
  // wsYear의 동지가 든 11월 ~ 다음해 11월 직전까지의 음력 월 구성
  function buildSui(wsYear) {
    if (suiCache[wsYear]) return suiCache[wsYear];
    var a = m11StartDateNum(wsYear);
    var b = m11StartDateNum(wsYear + 1);
    // 월 초하루 목록
    var starts = [];
    var kk = a.k;
    var dn = a.dateNum;
    while (dn < b.dateNum) {
      starts.push(dn);
      kk++;
      dn = kstDateNumOfJdUt(newMoonJdUt(kk));
    }
    starts.push(b.dateNum); // 종료 경계
    var nMonths = starts.length - 1; // 12 또는 13
    var leapIdx = -1;
    if (nMonths === 13) {
      // 중기(황경 30° 배수) 목록: 동지(wsYear) ~ 동지(wsYear+1)
      var zhongDates = [];
      var t1 = solarTermsOfYear(wsYear);
      var t2 = solarTermsOfYear(wsYear + 1);
      var all = t1.concat(t2);
      for (var i = 0; i < all.length; i++) {
        if (!all[i].isJeol) { // 짝수 인덱스=절, 홀수=중기
          var dnum = kstDateNumOfJdUt(all[i].jdUt);
          if (dnum >= starts[0] && dnum < starts[nMonths]) zhongDates.push(dnum);
        }
      }
      for (var mi = 1; mi < nMonths; mi++) { // 11월(동지 포함)은 윤달 불가
        var has = false;
        for (var zi = 0; zi < zhongDates.length; zi++) {
          if (zhongDates[zi] >= starts[mi] && zhongDates[zi] < starts[mi + 1]) { has = true; break; }
        }
        if (!has) { leapIdx = mi; break; }
      }
    }
    // 월 번호/음력 연도 부여 (11월부터 시작)
    var months = [];
    var num = 11, lunarYear = wsYear;
    for (var j = 0; j < nMonths; j++) {
      var isLeap = (j === leapIdx);
      if (!isLeap && j > 0) {
        num++;
        if (num === 13) { num = 1; lunarYear = wsYear + 1; }
      }
      months.push({
        start: starts[j], end: starts[j + 1],
        num: num, leap: isLeap, lunarYear: lunarYear,
        days: starts[j + 1] - starts[j]
      });
    }
    suiCache[wsYear] = months;
    return months;
  }

  function solarToLunar(y, m, d) {
    var dn = jdnFromCivil(y, m, d);
    var wsYear = y;
    if (m11StartDateNum(wsYear).dateNum > dn) wsYear = y - 1;
    var months = buildSui(wsYear);
    for (var i = 0; i < months.length; i++) {
      var mo = months[i];
      if (dn >= mo.start && dn < mo.end) {
        return {
          year: mo.lunarYear, month: mo.num, day: dn - mo.start + 1,
          leap: mo.leap, monthDays: mo.days
        };
      }
    }
    return null;
  }

  function lunarToSolar(ly, lm, leap, ld) {
    var wsYear = (lm >= 11) ? ly : ly - 1;
    var months = buildSui(wsYear);
    for (var i = 0; i < months.length; i++) {
      var mo = months[i];
      if (mo.lunarYear === ly && mo.num === lm && mo.leap === !!leap) {
        if (ld < 1 || ld > mo.days) return null;
        return civilFromJdn(mo.start + ld - 1);
      }
    }
    return null;
  }

  /* ---------------- 사주 계산 ---------------- */
  var JEOL_MONTH_BRANCH = {}; // 절 황경 → 월지
  // 입춘315→인(2), 경칩345→묘(3), 청명15→진(4), 입하45→사(5), 망종75→오(6), 소서105→미(7),
  // 입추135→신(8), 백로165→유(9), 한로195→술(10), 입동225→해(11), 대설255→자(0), 소한285→축(1)
  [[315, 2], [345, 3], [15, 4], [45, 5], [75, 6], [105, 7],
   [135, 8], [165, 9], [195, 10], [225, 11], [255, 0], [285, 1]]
    .forEach(function (p) { JEOL_MONTH_BRANCH[p[0]] = p[1]; });

  function jeolListAround(y) { // y-1 ~ y+1의 절(節)만 시간순으로
    var out = [];
    [y - 1, y, y + 1].forEach(function (yy) {
      solarTermsOfYear(yy).forEach(function (t) {
        if (t.isJeol) out.push(t);
      });
    });
    out.sort(function (a, b) { return a.jdUt - b.jdUt; });
    return out;
  }

  /**
   * computeSaju(opts)
   * opts: { year, month, day, hour, minute, timeUnknown,
   *         gender: 'M'|'F', useTrueSolarTime, applyDst }
   * 날짜/시각은 출생 당시 한국 벽시계 기준 양력.
   */
  function computeSaju(opts) {
    var y = opts.year, m = opts.month, d = opts.day;
    var timeUnknown = !!opts.timeUnknown;
    var hh = timeUnknown ? 12 : opts.hour;
    var mi = timeUnknown ? 0 : (opts.minute || 0);
    var applyDst = opts.applyDst !== false;
    var useTst = !!opts.useTrueSolarTime;

    var jdUt = wallClockToJdUt(y, m, d, hh, mi, applyDst);

    // ── 시주/일주용 유효 시각: 진태양시(서울 126.97°E) 또는 벽시계
    var effJd;
    if (useTst) {
      effJd = jdUt + 126.9784 / 15 / 24; // UT + 경도/15h ≈ 지방 평균태양시
    } else {
      var off = koreaOffsetMinutes(y, m, d, applyDst);
      effJd = jdUt + off / 1440;
    }
    var eff = civilFromJd(effJd);

    // ── 일주: 유효 시각 기준, 23시 이후는 다음 날(자시 시작)
    var dayY = eff.y, dayM = eff.m, dayD = eff.d;
    if (!timeUnknown && eff.hh >= 23) {
      var nx = civilFromJdn(jdnFromCivil(dayY, dayM, dayD) + 1);
      dayY = nx.y; dayM = nx.m; dayD = nx.d;
    }
    var dayIdx = dayGanzhiIndex(dayY, dayM, dayD);
    var dayStem = dayIdx % 10, dayBranch = dayIdx % 12;

    // ── 년주: 입춘 기준
    var ipchun = null;
    solarTermsOfYear(y).forEach(function (t) { if (t.name === '입춘') ipchun = t; });
    var sajuYear = (jdUt >= ipchun.jdUt) ? y : y - 1;
    var yearStem = ((sajuYear - 4) % 10 + 10) % 10;
    var yearBranch = ((sajuYear - 4) % 12 + 12) % 12;

    // ── 월주: 직전 절(節) 기준
    var jeols = jeolListAround(y);
    var prevJeol = null, nextJeol = null;
    for (var i = 0; i < jeols.length; i++) {
      if (jeols[i].jdUt <= jdUt) prevJeol = jeols[i];
      else { nextJeol = jeols[i]; break; }
    }
    var monthBranch = JEOL_MONTH_BRANCH[prevJeol.lambda];
    var monthOrdinal = (((prevJeol.lambda - 315) / 30) % 12 + 12) % 12;
    var monthStem = ((yearStem % 5) * 2 + 2 + monthOrdinal) % 10;

    // ── 시주
    var hourStem = null, hourBranch = null;
    if (!timeUnknown) {
      var tmin = eff.hh * 60 + eff.mi;
      hourBranch = Math.floor(((tmin + 60) % 1440) / 120);
      hourStem = ((dayStem % 5) * 2 + hourBranch) % 10;
    }

    // ── 대운
    var male = opts.gender !== 'F';
    var yearYang = STEM_YANG[yearStem];
    var forward = (yearYang && male) || (!yearYang && !male);
    var gapDays = forward ? (nextJeol.jdUt - jdUt) : (jdUt - prevJeol.jdUt);
    var daeunYears = gapDays / 3;
    var daeunStart = Math.max(1, Math.round(daeunYears));
    var monthIdx60 = null;
    for (var g = 0; g < 60; g++) {
      if (g % 10 === monthStem && g % 12 === monthBranch) { monthIdx60 = g; break; }
    }
    var daeunList = [];
    for (var k2 = 1; k2 <= 10; k2++) {
      var idx = ((monthIdx60 + (forward ? k2 : -k2)) % 60 + 60) % 60;
      daeunList.push({ age: daeunStart + (k2 - 1) * 10, ganzhi: ganzhiName(idx) });
    }

    return {
      input: { year: y, month: m, day: d, hour: timeUnknown ? null : hh, minute: timeUnknown ? null : mi,
        gender: male ? 'M' : 'F', timeUnknown: timeUnknown, useTrueSolarTime: useTst },
      jdUt: jdUt,
      effectiveTime: eff,
      sajuYear: sajuYear,
      pillars: {
        year: ganzhiName(yearStem === null ? 0 : (function () {
          for (var g = 0; g < 60; g++) if (g % 10 === yearStem && g % 12 === yearBranch) return g;
        })()),
        month: ganzhiName(monthIdx60),
        day: ganzhiName(dayIdx),
        hour: timeUnknown ? null : ganzhiName((function () {
          for (var g = 0; g < 60; g++) if (g % 10 === hourStem && g % 12 === hourBranch) return g;
        })())
      },
      terms: { prevJeol: prevJeol, nextJeol: nextJeol, ipchun: ipchun },
      daeun: { forward: forward, startAge: daeunStart, startYears: daeunYears, list: daeunList },
      lunar: solarToLunar(y, m, d)
    };
  }

  /* ---------------- 달력(월) 데이터 ---------------- */
  function monthCalendar(y, m) {
    var firstJdn = jdnFromCivil(y, m, 1);
    var nextMonth = (m === 12) ? { y: y + 1, m: 1 } : { y: y, m: m + 1 };
    var lastJdn = jdnFromCivil(nextMonth.y, nextMonth.m, 1) - 1;
    // 이 달에 드는 절기
    var termByDateNum = {};
    [y - 1, y, y + 1].forEach(function (yy) {
      if (yy < 1900 - 1 || yy > 2100 + 1) return;
      solarTermsOfYear(yy).forEach(function (t) {
        var dn = kstDateNumOfJdUt(t.jdUt);
        if (dn >= firstJdn && dn <= lastJdn) termByDateNum[dn] = t;
      });
    });
    var days = [];
    for (var jdn = firstJdn; jdn <= lastJdn; jdn++) {
      var c = civilFromJdn(jdn);
      var lunar = solarToLunar(c.y, c.m, c.d);
      var gz = ganzhiName(((jdn + 49) % 60 + 60) % 60);
      days.push({
        y: c.y, m: c.m, d: c.d,
        weekday: weekdayOfJdn(jdn),
        ganzhi: gz,
        lunar: lunar,
        term: termByDateNum[jdn] || null
      });
    }
    return { year: y, month: m, days: days };
  }

  /* ---------------- 내보내기 ---------------- */
  var Manse = {
    STEMS_KO: STEMS_KO, STEMS_HANJA: STEMS_HANJA, STEM_ELEM: STEM_ELEM, STEM_YANG: STEM_YANG,
    BRANCHES_KO: BRANCHES_KO, BRANCHES_HANJA: BRANCHES_HANJA,
    BRANCH_ELEM: BRANCH_ELEM, BRANCH_YANG: BRANCH_YANG, BRANCH_ANIMAL: BRANCH_ANIMAL,
    ELEM_KO: ELEM_KO, ELEM_HANJA: ELEM_HANJA, JIJANGGAN: JIJANGGAN,
    jdFromCivil: jdFromCivil, jdnFromCivil: jdnFromCivil, civilFromJdn: civilFromJdn,
    civilFromJd: civilFromJd,
    solarTermsOfYear: solarTermsOfYear,
    dayGanzhiIndex: dayGanzhiIndex, ganzhiName: ganzhiName,
    solarToLunar: solarToLunar, lunarToSolar: lunarToSolar,
    computeSaju: computeSaju, monthCalendar: monthCalendar,
    koreaOffsetMinutes: koreaOffsetMinutes
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Manse;
  global.Manse = Manse;
})(typeof window !== 'undefined' ? window : globalThis);
