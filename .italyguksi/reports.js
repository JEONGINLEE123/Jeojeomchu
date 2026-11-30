const currency = new Intl.NumberFormat('ko-KR');
const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

export function digits(value) {
  return String(value ?? '').replace(/[^0-9]/g, '').slice(0, 12);
}

function number(value) {
  return Number(digits(value));
}

function money(value) {
  return digits(value) === '' ? '' : currency.format(number(value));
}

export function accumulatedSales(fields) {
  const yesterday = digits(fields.yesterdaySales);
  const today = digits(fields.todaySales);
  return yesterday !== '' && today !== '' ? Number(yesterday) + Number(today) : null;
}

export function dinnerDifference(fields) {
  const today = digits(fields.todaySales);
  const lunch = digits(fields.lunchSales);
  return today !== '' && lunch !== '' ? Number(today) - Number(lunch) : null;
}

function lunchLines(fields) {
  return [
    '■ 런치',
    '런치 : ' + money(fields.lunchSales),
    '테이블 수 : ' + digits(fields.lunchTables),
    '고객 수 : ' + digits(fields.lunchGuests),
  ];
}

export function formatLunch(date, fields) {
  const [, month, day] = date.split('-').map(Number);
  return [month + '/' + day + ' 점심 매출입니다.', ...lunchLines(fields)].join('\n');
}

function sum(values) {
  return values.some(value => digits(value) !== '') ? values.reduce((total, value) => total + number(value), 0) : '';
}

export function totals(fields) {
  const difference = dinnerDifference(fields);
  const invalid = difference !== null && difference < 0;
  const dinnerSales = difference === null ? fields.dinnerSales : invalid ? '' : String(difference);
  const sales = invalid ? '' : digits(fields.todaySales) || sum([fields.lunchSales, dinnerSales]);
  const tables = sum([fields.lunchTables, fields.dinnerTables]);
  const guests = sum([fields.lunchGuests, fields.dinnerGuests]);
  const net = fields.net || sales;
  const discount = fields.discount || sum([fields.draw, fields.prepaid, fields.service, fields.otherDiscount]);
  return {
    sales,
    dinnerSales,
    tables,
    guests,
    net,
    discount,
    gross: fields.gross || sum([net, discount]),
  };
}

export function updateDailySalesAmounts(text, fields) {
  const difference = dinnerDifference(fields);
  if (difference === null || difference < 0) return text;
  const amounts = { 디너: money(difference), 저녁매출: money(difference), 총매출: money(fields.todaySales) };
  return text.replace(/^([ \t]*(디너|저녁[ \t]*매출|총[ \t]*매출)[ \t]*:[ \t]*)[\d,]*(?=[ \t]*(?:원)?\r?$)/gm,
    (_, prefix, label) => prefix + amounts[label.replace(/[ \t]/g, '')]);
}

export function summarizeEvent(entries) {
  const valid = entries.filter(entry => entry.name?.trim() || ['teams', 'guests', 'naver', 'google', 'map', 'friend'].some(key => digits(entry[key]) !== ''));
  const count = key => valid.reduce((total, entry) => total + number(entry[key]), 0);
  return {
    teams: count('teams'), guests: count('guests'),
    naver: count('naver'), google: count('google'), map: count('map'), friend: count('friend'),
    lines: valid.map(entry => '-' + (entry.name?.trim() || '담당자 미입력') + ' ' + number(entry.teams) +
      '건(' + number(entry.guests) + '명 N-' + number(entry.naver) + ' / G-' + number(entry.google) +
      ' / K맵-' + number(entry.map) + ' / 카친-' + number(entry.friend) + ')'),
  };
}

export function formatReports(date, draft) {
  const f = draft.fields;
  const [year, month, day] = date.split('-').map(Number);
  const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const total = totals(f);
  const accumulated = accumulatedSales(f);
  const s = summarizeEvent(draft.entries);
  const text = key => (f[key] || '').trim();
  const visitTeams = f.visitTeams || total.tables;
  const visitGuests = f.visitGuests || total.guests;
  const event = [
    '■ ' + (year % 100) + '년 ' + month + '월 ' + day + '일 뽑기 이벤트 현황',
    '방문팀수 / 방문인원수 : ' + number(visitTeams) + '팀/' + number(visitGuests) + '명',
    '참여팀수 / 참여인원수 : ' + s.teams + '팀/' + s.guests + '명',
    '(네이버 ' + s.naver + ' 구글 ' + s.google + ' 카맵 ' + s.map + ' 카친 ' + s.friend + ')',
    ...(s.lines.length ? ['', ...s.lines] : []),
  ];
  return {
    sales: [
      month + '/' + day + ' 매출입니다.',
      ...lunchLines(f),
      '■ 디너',
      '디너 : ' + money(total.dinnerSales),
      '테이블 수 : ' + digits(f.dinnerTables),
      '고객수 : ' + digits(f.dinnerGuests),
      '■ 토탈',
      '점심매출 : ' + money(f.lunchSales),
      '저녁매출 : ' + money(total.dinnerSales),
      '총 매출 : ' + money(total.sales),
      '테이블 수 : ' + total.tables,
      '고객수 : ' + total.guests,
    ].join('\n'),
    closing: [
      year + '년 ' + month + '월 ' + day + '일 ' + weekday + '요일 마감정산입니다.',
      '(' + (accumulated === null ? money(f.accumulated) : currency.format(accumulated)) + ')',
      '• 총매출액 : ' + money(total.gross),
      '• 순매출액 : ' + money(total.net),
      '• 카드매출 : ' + money(f.card),
      '• 현금매출 : ' + money(f.cash),
      '                 - 실물 : ' + money(f.cashPhysical),
      '                 - 계좌이체 : ' + money(f.cashTransfer),
      '                 - 현금영수증 : ' + money(f.cashReceipt),
      '                 - 일반현금 : ' + money(f.cashOther),
      '• 간편결제 : ' + money(f.easyPay),
      '• 할인내역 : ' + money(total.discount),
      '                 - 뽑기 : ' + money(f.draw),
      '                 - 선결제 할인 : ' + money(f.prepaid),
      '                 - 서비스 : ' + money(f.service),
      '                 - 기타 : ' + money(f.otherDiscount),
      '• 컴플레인 : ' + text('complaints'),
      '• 품절메뉴 : ' + text('soldOut'),
      '• 깨진기물 : ' + text('broken'),
      '• 특이사항(남은 메뉴 등 보고사항) : ' + text('notes'),
      '',
      ...event,
      '',
      '-중국손님 ' + number(f.chinaTeams) + '팀 ' + number(f.chinaGuests) + '명',
      '-일본손님 ' + number(f.japanTeams) + '팀 ' + number(f.japanGuests) + '명',
      '-서양손님 ' + number(f.westTeams) + '팀 ' + number(f.westGuests) + '명',
      '-체험단팀 ' + number(f.reviewTeams) + '팀 ' + number(f.reviewGuests) + '명',
      '',
      '■ 근무일지',
      '[직원]',
      text('staff'),
      '',
      '[스탭]',
      text('crew'),
    ].join('\n'),
    event: event.join('\n'),
  };
}
