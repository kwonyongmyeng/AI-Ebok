/* =====================================================================
 * app.js — 만세력 · 사주풀이 UI
 * ===================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var ELEM_CLASS = ['e-wood', 'e-fire', 'e-earth', 'e-metal', 'e-water'];

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------------- 탭 ---------------- */
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
      btn.classList.add('active');
      $('#' + btn.dataset.tab).classList.add('active');
    });
  });

  /* ---------------- 사주 입력 폼 ---------------- */
  function fillSelect(sel, from, to, suffix, selected) {
    for (var i = from; i <= to; i++) {
      var o = document.createElement('option');
      o.value = i;
      o.textContent = i + suffix;
      if (i === selected) o.selected = true;
      sel.appendChild(o);
    }
  }
  fillSelect($('#in-year'), 1900, 2100, '년', 1995);
  fillSelect($('#in-month'), 1, 12, '월', 7);
  fillSelect($('#in-day'), 1, 31, '일', 15);
  fillSelect($('#in-hour'), 0, 23, '시', 12);
  fillSelect($('#in-minute'), 0, 59, '분', 0);

  $('#in-time-unknown').addEventListener('change', function () {
    $('#in-hour').disabled = this.checked;
    $('#in-minute').disabled = this.checked;
  });

  document.querySelectorAll('input[name="caltype"]').forEach(function (r) {
    r.addEventListener('change', function () {
      $('#leap-wrap').style.display = (this.value === 'lunar') ? '' : 'none';
    });
  });

  $('#saju-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    try { runSaju(); } catch (e) {
      showError('계산 중 오류가 발생했습니다: ' + e.message);
    }
  });

  function showError(msg) {
    var box = $('#saju-result');
    box.innerHTML = '';
    box.appendChild(el('div', 'error-box', msg));
  }

  function runSaju() {
    var y = +$('#in-year').value, m = +$('#in-month').value, d = +$('#in-day').value;
    var isLunar = document.querySelector('input[name="caltype"]:checked').value === 'lunar';
    var isLeap = $('#in-leap').checked;
    var timeUnknown = $('#in-time-unknown').checked;
    var hh = +$('#in-hour').value, mi = +$('#in-minute').value;
    var gender = document.querySelector('input[name="gender"]:checked').value;
    var useTst = $('#in-tst').checked;

    var lunarInput = null;
    if (isLunar) {
      var conv = Manse.lunarToSolar(y, m, isLeap, d);
      if (!conv) {
        showError('음력 ' + y + '년 ' + (isLeap ? '윤' : '') + m + '월 ' + d + '일은 존재하지 않는 날짜입니다. 윤달 여부와 날짜를 확인해 주세요.');
        return;
      }
      lunarInput = { y: y, m: m, d: d, leap: isLeap };
      y = conv.y; m = conv.m; d = conv.d;
    } else {
      // 양력 날짜 유효성
      var maxD = [31, ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
      if (d > maxD) { showError(y + '년 ' + m + '월은 ' + maxD + '일까지 있습니다.'); return; }
    }

    var saju = Manse.computeSaju({
      year: y, month: m, day: d,
      hour: hh, minute: mi, timeUnknown: timeUnknown,
      gender: gender, useTrueSolarTime: useTst, applyDst: true
    });
    var analysis = Saju.analyze(saju);
    renderSaju(saju, analysis, lunarInput);
    $('#saju-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------------- 사주 결과 렌더링 ---------------- */
  function stemCell(stemIdx) {
    var e = Manse.STEM_ELEM[stemIdx];
    return '<div class="gz-tile ' + ELEM_CLASS[e] + '">'
      + '<span class="gz-hanja">' + Manse.STEMS_HANJA[stemIdx] + '</span>'
      + '<span class="gz-ko">' + Manse.STEMS_KO[stemIdx] + Manse.ELEM_KO[e]
      + '·' + (Manse.STEM_YANG[stemIdx] ? '양' : '음') + '</span></div>';
  }
  function branchCell(brIdx) {
    var e = Manse.BRANCH_ELEM[brIdx];
    return '<div class="gz-tile ' + ELEM_CLASS[e] + '">'
      + '<span class="gz-hanja">' + Manse.BRANCHES_HANJA[brIdx] + '</span>'
      + '<span class="gz-ko">' + Manse.BRANCHES_KO[brIdx] + Manse.ELEM_KO[e]
      + '·' + Manse.BRANCH_ANIMAL[brIdx] + '</span></div>';
  }
  function jijangganText(brIdx) {
    return Manse.JIJANGGAN[brIdx].map(function (s) { return Manse.STEMS_KO[s]; }).join(' ');
  }

  function renderSaju(saju, an, lunarInput) {
    var box = $('#saju-result');
    box.innerHTML = '';
    var p = saju.pillars;
    var inp = saju.input;

    // ── 요약 헤더
    var lun = saju.lunar;
    var genderKo = inp.gender === 'M' ? '남자' : '여자';
    var timeStr = inp.timeUnknown ? '시간 모름' : pad2(inp.hour) + ':' + pad2(inp.minute);
    var summary = '양력 ' + inp.year + '년 ' + inp.month + '월 ' + inp.day + '일 ' + timeStr + ' · ' + genderKo;
    if (lun) summary += '<br>음력 ' + lun.year + '년 ' + (lun.leap ? '윤' : '') + lun.month + '월 ' + lun.day + '일';
    if (lunarInput) summary += ' (음력으로 입력하신 날짜입니다)';
    summary += '<br>' + saju.sajuYear + '년 ' + p.year.ko + '(' + p.year.hanja + ')년 · '
      + Manse.BRANCH_ANIMAL[p.year.branch] + '띠';
    var head = el('section', 'card');
    head.appendChild(el('h2', null, '기본 정보'));
    head.appendChild(el('p', 'summary', summary));
    box.appendChild(head);

    // ── 원국 표 (시 일 월 년)
    var chart = el('section', 'card');
    chart.appendChild(el('h2', null, '사주 원국'));
    var cols = [
      { key: 'hour', label: '시주(時柱)' },
      { key: 'day', label: '일주(日柱)' },
      { key: 'month', label: '월주(月柱)' },
      { key: 'year', label: '년주(年柱)' }
    ];
    var rows = [
      { label: '십성', f: function (k) { return k === 'day' ? '<b>일간(나)</b>' : (an.sipseong[k] ? an.sipseong[k].stem : '－'); } },
      { label: '천간', f: function (k) { return p[k] ? stemCell(p[k].stem) : '<div class="gz-tile e-none">?</div>'; } },
      { label: '지지', f: function (k) { return p[k] ? branchCell(p[k].branch) : '<div class="gz-tile e-none">?</div>'; } },
      { label: '십성', f: function (k) { return an.sipseong[k] ? an.sipseong[k].branch : '－'; } },
      { label: '지장간', f: function (k) { return p[k] ? '<span class="small">' + jijangganText(p[k].branch) + '</span>' : '－'; } },
      { label: '12운성', f: function (k) { return an.sipseong[k] ? an.sipseong[k].unseong : '－'; } }
    ];
    var tbl = '<div class="chart-scroll"><table class="chart-table"><thead><tr><th></th>';
    cols.forEach(function (c) { tbl += '<th>' + c.label + '</th>'; });
    tbl += '</tr></thead><tbody>';
    rows.forEach(function (r) {
      tbl += '<tr><th>' + r.label + '</th>';
      cols.forEach(function (c) { tbl += '<td>' + r.f(c.key) + '</td>'; });
      tbl += '</tr>';
    });
    tbl += '</tbody></table></div>';
    if (inp.timeUnknown) tbl += '<p class="note">출생 시간을 몰라 시주는 계산하지 않았습니다.</p>';
    tbl += '<p class="note">절입: ' + fmtTermKst(saju.terms.prevJeol) + ' 이후 → '
      + Manse.BRANCHES_KO[p.month.branch] + '월. '
      + (inp.useTrueSolarTime ? '진태양시(서울 기준, 약 -32분) 보정 적용.' : '한국 표준시 그대로 사용.') + '</p>';
    chart.insertAdjacentHTML('beforeend', tbl);
    box.appendChild(chart);

    // ── 오행 분포
    var elemCard = el('section', 'card');
    elemCard.appendChild(el('h2', null, '오행 분포'));
    var totalP = an.element.power.reduce(function (a, b) { return a + b; }, 0) || 1;
    var bars = '<div class="elem-bars">';
    for (var i = 0; i < 5; i++) {
      var pct = Math.round(an.element.power[i] / totalP * 100);
      bars += '<div class="elem-row">'
        + '<span class="elem-label ' + ELEM_CLASS[i] + '-t">' + Manse.ELEM_KO[i] + ' ' + Manse.ELEM_HANJA[i] + '</span>'
        + '<span class="elem-track"><span class="elem-fill ' + ELEM_CLASS[i] + '" style="width:' + Math.max(pct, 2) + '%"></span></span>'
        + '<span class="elem-val">' + an.element.count[i] + '개 · ' + pct + '%</span></div>';
    }
    bars += '</div>';
    bars += '<p class="note">글자 수는 천간·지지 여덟 글자 기준, %는 지장간 세력까지 반영한 값입니다. '
      + '일간의 세력은 <b>' + an.strength.label + '</b>' + (an.strength.label === '중화' ? '로' : '으로') + ' 판정됩니다.</p>';
    elemCard.insertAdjacentHTML('beforeend', bars);
    box.appendChild(elemCard);

    // ── 대운
    var dCard = el('section', 'card');
    dCard.appendChild(el('h2', null, '대운 (' + (saju.daeun.forward ? '순행' : '역행') + ' · ' + saju.daeun.startAge + '세 시작)'));
    var now = new Date();
    var curAge = now.getFullYear() - inp.year + (function () {
      var md = (now.getMonth() + 1) * 100 + now.getDate();
      return md >= inp.month * 100 + inp.day ? 0 : -1;
    })();
    var dHtml = '<div class="daeun-scroll"><div class="daeun-list">';
    saju.daeun.list.forEach(function (dd) {
      var cur = (curAge >= dd.age && curAge < dd.age + 10);
      var e1 = Manse.STEM_ELEM[dd.ganzhi.stem], e2 = Manse.BRANCH_ELEM[dd.ganzhi.branch];
      dHtml += '<div class="daeun-item' + (cur ? ' current' : '') + '">'
        + '<span class="daeun-age">' + dd.age + '세</span>'
        + '<span class="daeun-gz"><span class="' + ELEM_CLASS[e1] + '-t">' + Manse.STEMS_HANJA[dd.ganzhi.stem] + '</span>'
        + '<span class="' + ELEM_CLASS[e2] + '-t">' + Manse.BRANCHES_HANJA[dd.ganzhi.branch] + '</span></span>'
        + '<span class="daeun-ko">' + dd.ganzhi.ko + '</span>'
        + (cur ? '<span class="daeun-now">지금</span>' : '')
        + '</div>';
    });
    dHtml += '</div></div><p class="note">나이는 태어난 날로부터 계산한 만나이 기준입니다.</p>';
    dCard.insertAdjacentHTML('beforeend', dHtml);
    box.appendChild(dCard);

    // ── 신살
    if (an.sinsal.length) {
      var sCard = el('section', 'card');
      sCard.appendChild(el('h2', null, '신살'));
      var sHtml = '<ul class="sinsal-list">';
      an.sinsal.forEach(function (s) {
        sHtml += '<li><span class="sinsal-chip">' + s.name + '</span>'
          + '<span class="sinsal-pos">' + s.pos + ' ' + s.branch + '</span> — ' + s.desc + '</li>';
      });
      sHtml += '</ul>';
      sCard.insertAdjacentHTML('beforeend', sHtml);
      box.appendChild(sCard);
    }

    // ── 풀이
    var iCard = el('section', 'card');
    iCard.appendChild(el('h2', null, '사주 풀이'));
    an.paragraphs.forEach(function (pg) {
      iCard.appendChild(el('h3', null, pg.title));
      iCard.appendChild(el('p', null, pg.text));
    });
    iCard.appendChild(el('p', 'disclaimer',
      '이 풀이는 명리학의 일반 이론을 바탕으로 자동 생성된 참고용 해석입니다. '
      + '실제 삶은 여덟 글자보다 훨씬 크고, 운명의 주인은 언제나 자기 자신입니다.'));
    box.appendChild(iCard);
  }

  function fmtTermKst(t) {
    var k = t.kst;
    return t.name + ' ' + k.y + '.' + k.m + '.' + k.d + ' ' + pad2(k.hh) + ':' + pad2(k.mi);
  }

  /* ---------------- 만세력 달력 ---------------- */
  var calY, calM;
  var todayD = new Date();
  var TODAY = { y: todayD.getFullYear(), m: todayD.getMonth() + 1, d: todayD.getDate() };

  fillSelect($('#cal-year'), 1900, 2100, '년', TODAY.y);
  fillSelect($('#cal-month'), 1, 12, '월', TODAY.m);

  function setCal(y, m) {
    calY = y; calM = m;
    $('#cal-year').value = y;
    $('#cal-month').value = m;
    renderCalendar();
  }
  $('#cal-prev').addEventListener('click', function () {
    var m = calM - 1, y = calY;
    if (m < 1) { m = 12; y--; }
    if (y >= 1900) setCal(y, m);
  });
  $('#cal-next').addEventListener('click', function () {
    var m = calM + 1, y = calY;
    if (m > 12) { m = 1; y++; }
    if (y <= 2100) setCal(y, m);
  });
  $('#cal-today').addEventListener('click', function () { setCal(TODAY.y, TODAY.m); });
  $('#cal-year').addEventListener('change', function () { setCal(+this.value, calM); });
  $('#cal-month').addEventListener('change', function () { setCal(calY, +this.value); });

  function holidayName(lunar, y, m, d) {
    if (!lunar || lunar.leap) return null;
    if (lunar.month === 1 && lunar.day === 1) return '설날';
    if (lunar.month === 1 && lunar.day === 15) return '대보름';
    if (lunar.month === 4 && lunar.day === 8) return '초파일';
    if (lunar.month === 5 && lunar.day === 5) return '단오';
    if (lunar.month === 8 && lunar.day === 15) return '추석';
    // 설 전날(음 12월 말일)
    if (lunar.month === 12 && lunar.day === lunar.monthDays) return '섣달그믐';
    return null;
  }

  function renderCalendar() {
    var data = Manse.monthCalendar(calY, calM);
    // 월 표제: 이 달 1일과 말일 시점의 년주 표시
    var first = data.days[0], last = data.days[data.days.length - 1];
    var yearGz = Manse.ganzhiName((function () {
      var sy = calY;
      var ipchun = Manse.solarTermsOfYear(calY).filter(function (t) { return t.name === '입춘'; })[0];
      var ipDn = Manse.jdnFromCivil(ipchun.kst.y, ipchun.kst.m, ipchun.kst.d);
      if (Manse.jdnFromCivil(calY, calM, 15) < ipDn) sy = calY - 1;
      for (var g = 0; g < 60; g++) {
        if (g % 10 === ((sy - 4) % 10 + 10) % 10 && g % 12 === ((sy - 4) % 12 + 12) % 12) return g;
      }
    })());
    $('#cal-title').innerHTML = calY + '년 ' + calM + '월'
      + ' <span class="cal-year-gz">' + yearGz.ko + '(' + yearGz.hanja + ')년</span>';

    var grid = $('#cal-grid');
    grid.innerHTML = '';
    ['일', '월', '화', '수', '목', '금', '토'].forEach(function (w, i) {
      grid.appendChild(el('div', 'cal-head' + (i === 0 ? ' sun' : i === 6 ? ' sat' : ''), w));
    });
    // 앞 여백
    for (var b = 0; b < first.weekday; b++) grid.appendChild(el('div', 'cal-cell empty'));
    data.days.forEach(function (day) {
      var cls = 'cal-cell';
      if (day.weekday === 0) cls += ' sun';
      if (day.weekday === 6) cls += ' sat';
      if (day.y === TODAY.y && day.m === TODAY.m && day.d === TODAY.d) cls += ' today';
      var cell = el('div', cls);
      var lunStr = '';
      if (day.lunar) {
        lunStr = (day.lunar.leap ? '윤' : '') + day.lunar.month + '.' + day.lunar.day;
        if (day.lunar.day === 1) lunStr = '<b>음 ' + lunStr + '</b>';
      }
      var hol = holidayName(day.lunar, day.y, day.m, day.d);
      var html = '<div class="cal-solar">' + day.d + '</div>'
        + '<div class="cal-gz">' + day.ganzhi.ko + '<span class="cal-gz-hj">' + day.ganzhi.hanja + '</span></div>'
        + '<div class="cal-lunar">' + lunStr + '</div>';
      if (day.term) {
        html += '<div class="cal-term">' + day.term.name + ' ' + pad2(day.term.kst.hh) + ':' + pad2(day.term.kst.mi) + '</div>';
      }
      if (hol) html += '<div class="cal-holiday">' + hol + '</div>';
      cell.innerHTML = html;
      cell.addEventListener('click', function () { showDayDetail(day); });
      grid.appendChild(cell);
    });
  }

  function showDayDetail(day) {
    var saju = Manse.computeSaju({
      year: day.y, month: day.m, day: day.d,
      timeUnknown: true, gender: 'M', useTrueSolarTime: false
    });
    var p = saju.pillars;
    var html = '<h3>' + day.y + '년 ' + day.m + '월 ' + day.d + '일 ('
      + ['일', '월', '화', '수', '목', '금', '토'][day.weekday] + ')</h3>'
      + '<p>일진 <b>' + day.ganzhi.ko + '(' + day.ganzhi.hanja + ')</b>'
      + ' · 월건 <b>' + p.month.ko + '(' + p.month.hanja + ')</b>'
      + ' · 세차 <b>' + p.year.ko + '(' + p.year.hanja + ')</b></p>';
    if (day.lunar) {
      html += '<p>음력 ' + day.lunar.year + '년 ' + (day.lunar.leap ? '윤' : '') + day.lunar.month + '월 ' + day.lunar.day + '일'
        + (day.lunar.monthDays === 30 ? ' (큰달)' : ' (작은달)') + '</p>';
    }
    if (day.term) {
      html += '<p>절기 <b>' + day.term.name + '</b> — ' + fmtTermKst(day.term).replace(day.term.name + ' ', '') + ' (KST)</p>';
    }
    html += '<button type="button" id="detail-to-saju" class="btn-secondary">이 날짜로 사주 보기</button>';
    var boxd = $('#cal-detail');
    boxd.innerHTML = html;
    boxd.style.display = '';
    $('#detail-to-saju').addEventListener('click', function () {
      $('#in-year').value = day.y;
      $('#in-month').value = day.m;
      $('#in-day').value = day.d;
      document.querySelector('input[name="caltype"][value="solar"]').checked = true;
      $('#leap-wrap').style.display = 'none';
      document.querySelector('.tab-btn[data-tab="tab-saju"]').click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------------- 초기화 ---------------- */
  setCal(TODAY.y, TODAY.m);
})();
