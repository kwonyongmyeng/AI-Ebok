/* =====================================================================
 * saju.js — 사주 해석 모듈 (십성 · 12운성 · 신살 · 오행 분석 · 풀이 텍스트)
 * manseryeok.js(Manse)에 의존
 * ===================================================================== */
(function (global) {
  'use strict';

  var Manse = global.Manse || (typeof require !== 'undefined' ? require('./manseryeok.js') : null);

  /* ---------------- 십성 ---------------- */
  var SIPSEONG_NAMES = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];

  // dayStem(일간) 기준 targetStem의 십성
  function sipseongOfStem(dayStem, targetStem) {
    var de = Manse.STEM_ELEM[dayStem], te = Manse.STEM_ELEM[targetStem];
    var samePolarity = Manse.STEM_YANG[dayStem] === Manse.STEM_YANG[targetStem];
    var rel = (te - de + 5) % 5; // 0비겁 1식상 2재성 3관성 4인성
    // 관계: 내가 생(식상)=+1, 내가 극(재성)=+2, 나를 극(관성)=+3, 나를 생(인성)=+4
    var base = rel * 2;
    return base + (samePolarity ? 0 : 1);
  }

  // 지지의 십성: 지장간 본기(정기) 기준
  function sipseongOfBranch(dayStem, branch) {
    var hidden = Manse.JIJANGGAN[branch];
    return sipseongOfStem(dayStem, hidden[hidden.length - 1]);
  }

  /* ---------------- 12운성 ---------------- */
  var UNSEONG_NAMES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  // 각 일간의 장생 지지: 갑해 을오 병인 정유 무인 기유 경사 신자 임신 계묘
  var JANGSAENG_BRANCH = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];

  function unseong(dayStem, branch) {
    var start = JANGSAENG_BRANCH[dayStem];
    var step;
    if (Manse.STEM_YANG[dayStem]) step = (branch - start + 12) % 12;      // 양간 순행
    else step = (start - branch + 12) % 12;                               // 음간 역행
    return UNSEONG_NAMES[step];
  }

  /* ---------------- 신살 ---------------- */
  // 천을귀인: 일간 기준 지지 (갑무경→축미, 을기→자신, 병정→해유, 신→오인, 임계→묘사)
  var CHEONEUL = {
    0: [1, 7], 4: [1, 7], 6: [1, 7],
    1: [0, 8], 5: [0, 8],
    2: [11, 9], 3: [11, 9],
    7: [6, 2],
    8: [3, 5], 9: [3, 5]
  };
  // 삼합 그룹 인덱스: 신자진0 인오술1 사유축2 해묘미3
  function samhapGroup(branch) {
    return [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3][branch];
  }
  var YEOKMA = [2, 8, 11, 5];   // 그룹별 역마 지지
  var DOHWA = [9, 3, 6, 0];     // 도화
  var HWAGAE = [4, 10, 1, 7];   // 화개

  function findSinsal(pillars) {
    var out = [];
    var dayStem = pillars.day.stem;
    var branches = [];
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      if (pillars[k]) branches.push({ pos: k, b: pillars[k].branch });
    });
    var posKo = { year: '년지', month: '월지', day: '일지', hour: '시지' };

    var cheoneul = CHEONEUL[dayStem] || [];
    branches.forEach(function (x) {
      if (cheoneul.indexOf(x.b) >= 0) {
        out.push({ name: '천을귀인', pos: posKo[x.pos], branch: Manse.BRANCHES_KO[x.b],
          desc: '가장 길한 귀인성. 어려울 때 도움을 주는 사람이 나타나고 위기를 넘기는 힘이 있습니다.' });
      }
    });
    // 년지·일지 기준 역마/도화/화개
    ['year', 'day'].forEach(function (baseKey) {
      if (!pillars[baseKey]) return;
      var g = samhapGroup(pillars[baseKey].b !== undefined ? pillars[baseKey].b : pillars[baseKey].branch);
      branches.forEach(function (x) {
        if (x.pos === baseKey) return;
        if (x.b === YEOKMA[g] && !out.some(function (o) { return o.name === '역마' && o.pos === posKo[x.pos]; })) {
          out.push({ name: '역마', pos: posKo[x.pos], branch: Manse.BRANCHES_KO[x.b],
            desc: '이동·변화의 별. 여행, 이사, 해외, 활동적인 직업과 인연이 깊습니다.' });
        }
        if (x.b === DOHWA[g] && !out.some(function (o) { return o.name === '도화' && o.pos === posKo[x.pos]; })) {
          out.push({ name: '도화', pos: posKo[x.pos], branch: Manse.BRANCHES_KO[x.b],
            desc: '매력과 인기의 별. 사람을 끌어당기는 힘이 있어 대인 관계·예술 분야에 유리합니다.' });
        }
        if (x.b === HWAGAE[g] && !out.some(function (o) { return o.name === '화개' && o.pos === posKo[x.pos]; })) {
          out.push({ name: '화개', pos: posKo[x.pos], branch: Manse.BRANCHES_KO[x.b],
            desc: '예술·학문·종교의 별. 혼자 몰두하는 힘이 강하고 정신 세계가 깊습니다.' });
        }
      });
    });
    // 괴강 (경진 경술 임진 임술 무술)
    ['day'].forEach(function (k) {
      var p = pillars[k];
      if (!p) return;
      var gk = ['경진', '경술', '임진', '임술', '무술'];
      if (gk.indexOf(p.ko) >= 0) {
        out.push({ name: '괴강', pos: '일주', branch: p.ko,
          desc: '기질이 강하고 총명하며 결단력이 뛰어난 별. 리더십이 강한 만큼 고집도 셉니다.' });
      }
    });
    return out;
  }

  /* ---------------- 오행 분석 ---------------- */
  // 지장간 가중치 포함 오행 세기
  function elementPower(pillars) {
    var power = [0, 0, 0, 0, 0];
    var count = [0, 0, 0, 0, 0];
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      var p = pillars[k];
      if (!p) return;
      var w = (k === 'month') ? 1.5 : 1;
      power[Manse.STEM_ELEM[p.stem]] += 10 * w;
      count[Manse.STEM_ELEM[p.stem]]++;
      count[Manse.BRANCH_ELEM[p.branch]]++;
      var hidden = Manse.JIJANGGAN[p.branch];
      var hw = hidden.length === 2 ? [3, 7] : [2, 2, 6];
      hidden.forEach(function (st, i) {
        power[Manse.STEM_ELEM[st]] += hw[i] * w;
      });
    });
    return { power: power, count: count };
  }

  // 신강/신약 대략 판정
  function strengthOfDayMaster(pillars) {
    var dayStem = pillars.day.stem;
    var de = Manse.STEM_ELEM[dayStem];
    var support = 0, drain = 0, total = 0;
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      var p = pillars[k];
      if (!p) return;
      var w = (k === 'month') ? 2 : 1;
      [{ e: Manse.STEM_ELEM[p.stem], ww: 1 * w },
       { e: Manse.STEM_ELEM[Manse.JIJANGGAN[p.branch][Manse.JIJANGGAN[p.branch].length - 1]], ww: 1.2 * w }]
        .forEach(function (x) {
          if (k === 'day' && x.ww === 1 * w && x.e === de) return; // 일간 자신 제외
          var rel = (x.e - de + 5) % 5;
          if (rel === 0 || rel === 4) support += x.ww; // 비겁·인성
          else drain += x.ww;
          total += x.ww;
        });
    });
    var ratio = total ? support / total : 0.5;
    var label;
    if (ratio >= 0.62) label = '신강';
    else if (ratio >= 0.45) label = '중화';
    else label = '신약';
    return { ratio: ratio, label: label, support: support, drain: drain };
  }

  /* ---------------- 풀이 텍스트 ---------------- */
  var ILGAN_DESC = [
    '갑목(甲木)은 하늘로 곧게 자라는 큰 나무입니다. 진취적이고 리더십이 강하며, 한번 세운 뜻을 굽히지 않는 대쪽 같은 기질이 있습니다. 시작하는 힘과 개척 정신이 뛰어나지만, 융통성이 부족해 꺾이면 크게 상처받는 면도 있습니다. 명분과 자존심을 중시하며 남 밑에 있기보다 스스로 이끄는 자리가 어울립니다.',
    '을목(乙木)은 부드러운 화초·덩굴의 나무입니다. 유연하고 적응력이 뛰어나 어떤 환경에서도 살아남는 강한 생명력을 지녔습니다. 겉은 온화하고 섬세하지만 속은 끈질기고 실속이 있습니다. 사람의 마음을 읽는 감각이 좋아 협상·예술·서비스 분야에 재능을 보입니다.',
    '병화(丙火)는 만물을 비추는 태양입니다. 밝고 정열적이며 숨김이 없어 어디서나 존재감이 뚜렷합니다. 베풀기를 좋아하고 낙천적이지만, 감정 기복이 있고 뒷심이 아쉬울 때가 있습니다. 사람들 앞에 서는 일, 널리 알리고 이끄는 일에서 빛을 발합니다.',
    '정화(丁火)는 어둠을 밝히는 촛불·등불입니다. 겉은 조용하고 온화하지만 내면에 뜨거운 열정과 집중력을 품고 있습니다. 헌신적이고 배려심이 깊으며, 한 분야를 파고드는 정밀함이 있습니다. 감수성이 예민해 예술·연구·의료 분야와 인연이 깊습니다.',
    '무토(戊土)는 크고 높은 산입니다. 중후하고 믿음직하며 쉽게 흔들리지 않는 뚝심이 있습니다. 포용력이 커서 사람들이 기대는 존재가 되지만, 속마음을 잘 드러내지 않고 변화에 느린 면도 있습니다. 중재자·관리자 역할, 큰 조직의 중심에 어울립니다.',
    '기토(己土)는 곡식을 기르는 기름진 논밭입니다. 온화하고 실속 있으며 무엇이든 받아들여 길러내는 힘이 있습니다. 겉은 순해 보여도 속은 치밀하고 자기 관리가 뛰어납니다. 교육·양성·실무 분야에서 꾸준히 성과를 쌓는 유형입니다.',
    '경금(庚金)은 제련되지 않은 원석·무쇠입니다. 강직하고 결단력이 있으며 의리를 중시합니다. 불의를 참지 못하고 맺고 끊음이 분명해 주변의 신뢰를 얻지만, 지나치면 독선으로 보일 수 있습니다. 승부가 분명한 분야, 개혁하고 바로잡는 일에 강합니다.',
    '신금(辛金)은 세공된 보석·날카로운 칼입니다. 섬세하고 예리하며 완벽주의적인 미감이 있습니다. 자존심이 강하고 깔끔한 것을 좋아하며, 은근한 승부욕이 대단합니다. 전문 기술·금융·예술처럼 정교함이 필요한 분야에서 두각을 나타냅니다.',
    '임수(壬水)는 큰 강과 바다입니다. 도량이 넓고 지혜로우며 흐름을 읽는 통찰력이 있습니다. 새로운 것을 두려워하지 않고 포부가 크지만, 마음이 한곳에 오래 머물지 않는 면도 있습니다. 무역·기획·연구처럼 스케일이 크고 유동적인 분야가 어울립니다.',
    '계수(癸水)는 만물을 적시는 비·이슬·샘물입니다. 총명하고 상상력이 풍부하며 통찰이 깊고 조용히 스며드는 힘이 있습니다. 감성이 섬세해 남의 마음을 잘 헤아리지만 속을 다 보여주지는 않습니다. 학문·문예·상담 등 지혜를 쓰는 분야와 인연이 깊습니다.'
  ];

  var ELEM_EXCESS = [
    '목(木)이 강하면 추진력과 성장 욕구가 크지만 고집과 경쟁심이 지나칠 수 있습니다. 금(金)의 절제와 토(土)의 안정이 균형을 잡아 줍니다.',
    '화(火)가 강하면 열정과 표현력이 넘치지만 조급함과 감정 기복이 따를 수 있습니다. 수(水)의 차분함으로 식혀 주면 좋습니다.',
    '토(土)가 강하면 신중하고 듬직하지만 변화를 꺼려 기회를 놓칠 수 있습니다. 목(木)의 활력이 흙을 갈아 생기를 줍니다.',
    '금(金)이 강하면 원칙과 결단이 분명하지만 냉정하고 융통성이 부족해 보일 수 있습니다. 화(火)의 온기가 금을 다듬어 줍니다.',
    '수(水)가 강하면 지혜와 유연함이 뛰어나지만 생각이 많아 실행이 늦어질 수 있습니다. 토(土)의 현실감이 물길을 잡아 줍니다.'
  ];
  var ELEM_LACK = [
    '목(木)이 약하면 시작하는 힘과 자기 주장이 부족하기 쉽습니다. 새로운 도전과 학습으로 목의 기운을 보충하면 좋습니다.',
    '화(火)가 약하면 표현력과 추진의 온도가 낮아 존재감이 묻히기 쉽습니다. 밝은 활동과 사람들과의 교류가 화를 살립니다.',
    '토(土)가 약하면 꾸준함과 안정감이 아쉬워 계획이 흔들리기 쉽습니다. 규칙적인 생활과 신용 관리가 토를 든든하게 합니다.',
    '금(金)이 약하면 마무리와 결단이 흐려지기 쉽습니다. 원칙을 정하고 정리하는 습관이 금의 기운을 세워 줍니다.',
    '수(水)가 약하면 융통성과 재충전이 부족해 지치기 쉽습니다. 휴식과 공부, 깊은 사색이 수를 채워 줍니다.'
  ];

  var SIPSEONG_DESC = {
    '비견': '자립심과 주체성의 별. 동료·형제와의 인연이 강하고 내 힘으로 서려는 기질이 뚜렷합니다.',
    '겁재': '승부욕과 추진력의 별. 경쟁 속에서 강해지지만 재물 관리에는 신중함이 필요합니다.',
    '식신': '재능과 여유, 의식주의 별. 표현하고 만들어 내는 힘이 있어 먹을 복과 재주가 따릅니다.',
    '상관': '총명함과 언변, 끼의 별. 틀을 깨는 창의력이 뛰어나지만 윗사람과의 마찰은 조심해야 합니다.',
    '편재': '활동적인 재물의 별. 스케일 크게 벌어들이는 사업 감각과 씀씀이의 호탕함이 있습니다.',
    '정재': '성실한 재물의 별. 꾸준히 모으고 관리하는 알뜰함과 신용이 재산이 됩니다.',
    '편관': '도전과 책임, 카리스마의 별. 압박을 견디는 힘이 강해 큰 자리를 감당할 수 있습니다.',
    '정관': '명예와 원칙, 안정의 별. 조직에서 인정받는 반듯함과 책임감이 돋보입니다.',
    '편인': '직관과 특수 재능의 별. 남다른 발상과 전문 분야의 감각이 뛰어납니다.',
    '정인': '학문과 덕망, 보호의 별. 배우고 익히는 복이 있고 어른의 도움이 따릅니다.'
  };

  var SEASON_NOTE = {
    2: '봄(입춘~)의 문턱에 태어나 만물이 움트는 생동의 기운을 타고났습니다.',
    3: '봄의 한가운데 태어나 자라나는 목(木)의 기운이 왕성합니다.',
    4: '봄에서 여름으로 넘어가는 길목에 태어나 부드러운 흙의 기운을 지녔습니다.',
    5: '초여름에 태어나 뻗어 나가는 화(火)의 기운이 살아 있습니다.',
    6: '한여름에 태어나 뜨거운 화(火)의 기운이 왕성합니다.',
    7: '늦여름에 태어나 무르익은 흙의 기운을 지녔습니다.',
    8: '초가을에 태어나 결실을 준비하는 금(金)의 기운이 살아 있습니다.',
    9: '가을의 한가운데 태어나 거두어들이는 금(金)의 기운이 왕성합니다.',
    10: '가을에서 겨울로 넘어가는 길목에 태어나 갈무리하는 흙의 기운을 지녔습니다.',
    11: '초겨울에 태어나 고요히 저장하는 수(水)의 기운이 살아 있습니다.',
    0: '한겨울에 태어나 깊고 차가운 수(水)의 기운이 왕성합니다.',
    1: '겨울의 끝자락에 태어나 봄을 준비하는 언 땅의 기운을 지녔습니다.'
  };

  /* ---------------- 종합 분석 ---------------- */
  function analyze(saju) {
    var pillars = saju.pillars;
    var dayStem = pillars.day.stem;

    // 십성 (천간·지지)
    var sipseong = {};
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      var p = pillars[k];
      if (!p) { sipseong[k] = null; return; }
      sipseong[k] = {
        stem: (k === 'day') ? '일간(나)' : SIPSEONG_NAMES[sipseongOfStem(dayStem, p.stem)],
        branch: SIPSEONG_NAMES[sipseongOfBranch(dayStem, p.branch)],
        unseong: unseong(dayStem, p.branch)
      };
    });

    // 십성 분포 집계
    var ssCount = {};
    SIPSEONG_NAMES.forEach(function (n) { ssCount[n] = 0; });
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      var p = pillars[k];
      if (!p) return;
      if (k !== 'day') ssCount[SIPSEONG_NAMES[sipseongOfStem(dayStem, p.stem)]]++;
      ssCount[SIPSEONG_NAMES[sipseongOfBranch(dayStem, p.branch)]]++;
    });
    var dominant = null, domMax = 0;
    SIPSEONG_NAMES.forEach(function (n) {
      if (ssCount[n] > domMax) { domMax = ssCount[n]; dominant = n; }
    });

    var elem = elementPower(pillars);
    var strength = strengthOfDayMaster(pillars);
    var sinsal = findSinsal(pillars);

    // 오행 과다/부족
    var totalPower = elem.power.reduce(function (a, b) { return a + b; }, 0);
    var maxE = 0, minE = 0;
    for (var i = 1; i < 5; i++) {
      if (elem.power[i] > elem.power[maxE]) maxE = i;
      if (elem.power[i] < elem.power[minE]) minE = i;
    }

    // 풀이 문단 구성
    var paragraphs = [];
    paragraphs.push({
      title: '일간 — 나의 본질',
      text: '당신의 일간(日干)은 ' + Manse.STEMS_KO[dayStem] + Manse.ELEM_KO[Manse.STEM_ELEM[dayStem]]
        + '(' + Manse.STEMS_HANJA[dayStem] + Manse.ELEM_HANJA[Manse.STEM_ELEM[dayStem]] + ')입니다. '
        + ILGAN_DESC[dayStem]
    });
    paragraphs.push({
      title: '태어난 계절의 기운',
      text: SEASON_NOTE[pillars.month.branch] + ' 일간의 힘은 '
        + (strength.label === '신강'
          ? '강한 편(신강)입니다. 자기 확신과 추진력이 좋으니, 기운을 덜어내는 활동 — 표현하고 베풀고 성취하는 일 — 에 적극적으로 쓰는 것이 운을 살리는 길입니다.'
          : strength.label === '신약'
            ? '다소 약한 편(신약)입니다. 주변의 도움과 배움(인성), 동료의 지지(비겁)가 큰 힘이 되니, 혼자 무리하기보다 함께 가는 전략이 유리합니다.'
            : '균형 잡힌 편(중화)입니다. 상황에 따라 밀고 당길 줄 아는 유연함이 있어 큰 굴곡 없이 운을 운용할 수 있는 좋은 구조입니다.')
    });
    if (totalPower > 0) {
      var t2 = '사주 여덟 글자의 오행을 보면 ' + Manse.ELEM_KO[maxE] + '(' + Manse.ELEM_HANJA[maxE] + ') 기운이 가장 왕성하고 '
        + Manse.ELEM_KO[minE] + '(' + Manse.ELEM_HANJA[minE] + ') 기운이 가장 약합니다. '
        + ELEM_EXCESS[maxE];
      if (elem.count[minE] === 0) t2 += ' 특히 ' + Manse.ELEM_KO[minE] + ' 기운이 원국에 드러나 있지 않으니, ' + ELEM_LACK[minE];
      paragraphs.push({ title: '오행의 균형', text: t2 });
    }
    if (dominant && domMax >= 2) {
      paragraphs.push({
        title: '두드러진 십성 — ' + dominant,
        text: '원국에서 ' + dominant + '이(가) ' + domMax + '개로 가장 두드러집니다. ' + SIPSEONG_DESC[dominant]
      });
    }
    paragraphs.push({
      title: '대운의 흐름',
      text: '대운은 ' + (saju.daeun.forward ? '순행' : '역행') + '하며, 약 ' + saju.daeun.startAge
        + '세부터 10년 주기로 새로운 운의 계절이 열립니다. 아래 대운표에서 각 시기의 간지를 확인해 보세요. '
        + '대운은 좋고 나쁨이 정해진 것이 아니라, 그 시기에 흐르는 기운의 방향을 뜻합니다.'
    });

    return {
      sipseong: sipseong,
      sipseongCount: ssCount,
      dominantSipseong: dominant,
      element: elem,
      strength: strength,
      sinsal: sinsal,
      paragraphs: paragraphs
    };
  }

  var Saju = {
    SIPSEONG_NAMES: SIPSEONG_NAMES,
    UNSEONG_NAMES: UNSEONG_NAMES,
    sipseongOfStem: sipseongOfStem,
    sipseongOfBranch: sipseongOfBranch,
    unseong: unseong,
    findSinsal: findSinsal,
    elementPower: elementPower,
    strengthOfDayMaster: strengthOfDayMaster,
    analyze: analyze
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Saju;
  global.Saju = Saju;
})(typeof window !== 'undefined' ? window : globalThis);
