import { calculatePayments } from './sales-calculation.mjs';

export const monthlySalesFields = [
  ['gross', '총매출'], ['net', '순매출'], ['card', '카드'],
  ['cash', '현금'], ['easy-pay', '간편결제'], ['discount', '할인'],
];

export const monthlyMenu = [
  ['파스타', [
    ['pasta-tripe', '숯불대창돌솥파스타'],
    ['pasta-gopchang', '곱창치즈돌솥파스타'],
    ['pasta-gnocchi', '머쉬룸트러플뇨끼'],
    ['pasta-vongole', '청양봉골레크림파스타'],
    ['pasta-clam', '얼큰바지락전골파스타'],
    ['pasta-brisket', '차돌깻잎들기름파스타'],
    ['pasta-tteokbokki', '부라타라구돌솥떡볶이'],
    ['pasta-bulgogi', '청양불고기크림파스타'],
    ['pasta-abalone', '전복내장파스타'],
    ['pasta-galbi-ragu', '갈비라구청양파스타'],
    ['pasta-jangjorim-spicy', '장조림버터파스타(기본 매콤)'],
    ['pasta-jangjorim-mild', '장조림버터파스타(안맵게)'],
  ]],
  ['리조또', [
    ['risotto-chicken', '반계마늘돌솥리조또'],
    ['risotto-paella', '갑오징어돌솥빠에야'],
    ['risotto-galbi', '숯불갈비/깍두기돌솥리조또'],
    ['risotto-bacon', '들깨/베이컨리소토'],
    ['risotto-abalone', '전복돌솥리조또'],
  ]],
  ['샐러드', [
    ['salad-galbi', '알배추/갈비쌈'],
    ['salad-burrata', '토마토부라타'],
    ['salad-fries', '감자튀김/트러플마요'],
    ['salad-caprese', '깻잎카프레제'],
  ]],
  ['피자/스테이크', [
    ['pizza-bulgogi', '숯불불고기쌈피자'],
    ['steak-hanwoo', '한우++채끝스테이크'],
  ]],
  ['주류', [
    ['drink-corkage', '콜키지'],
    ['drink-omija', '오미자석류하이볼'],
    ['drink-heineken', '하이네켄'],
    ['wine-g-cannon', 'G/ 캐넌 오크, 샤르도네'],
    ['wine-g-louis', 'G/ 루이 페드리에'],
    ['drink-blanc', '1664 블랑'],
    ['wine-g-chardonnay', 'G/ 장 발몽 샤르도네'],
    ['drink-stella', '스텔라'],
    ['wine-g-sauvignon', 'G/ 장 발몽 소비뇽'],
    ['drink-earl-grey', '얼그레이진저하이볼'],
    ['wine-g-merlot', 'G/ 장 발몽 메를로'],
    ['drink-sujeonggwa', '수정과하이볼'],
    ['wine-sauvignon', '장 발몽 까베르네소비뇽'],
    ['wine-merlot', '장 발몽 메를로'],
    ['wine-g-cabernet', 'G/ 장 발몽 까베르네쇼'],
  ]],
  ['음료', [
    ['soft-coke-zero', '콜라제로'],
    ['soft-coke', '콜라'],
    ['soft-cider-zero', '사이다제로'],
    ['soft-cider', '사이다'],
    ['soft-muscat', '샤인머스켓에이드'],
    ['soft-grapefruit', '오렌지자몽에이드'],
    ['soft-peach', '복숭아에이드'],
    ['soft-americano', '아메리카노'],
    ['soft-chamomile', '캐모마일'],
    ['soft-dalsim', '달심 클렌즈 스파클링'],
  ]],
  ['디저트', [
    ['dessert-gelato', '인절미젤라또'],
    ['dessert-tiramisu', '인절미티라미수'],
    ['dessert-extra-scoop', '인절미젤라또 1스쿱 추가'],
  ]],
];

export const isMonthlyPeriod = month => /^20\d\d-(0[1-9]|1[0-2])$/.test(month);
const numberFormat = new Intl.NumberFormat('ko-KR');
const paymentLabels = ['카   드', '현   금', '간편결제', '할   인'];

export function formatMonthlyClose(month, fields, calculated = monthlyPayments(fields)) {
  const value = key => calculated[key] === undefined || calculated[key] === ''
    ? '' : ' ' + numberFormat.format(Number(calculated[key]));
  const sales = monthlySalesFields.map(([key, label], index) => {
    const name = index < 2 ? '• ' + label : '               ' + paymentLabels[index - 2];
    return name + ' :' + value(key);
  });
  const menus = monthlyMenu.map(([title, items]) =>
    ['[' + title + ']', ...items.map(([key, label]) => label + ':' + value(key))].join('\n'));
  return ['이태리국시 대전점 ' + Number(month.slice(5)) + '월 월말정산입니다.\n' + sales.join('\n'), ...menus].join('\n\n');
}

export function monthlyPayments(fields) {
  return calculatePayments(fields, 'easy-pay');
}

export function mergeMonthlyFields(base, mine, saved) {
  const fields = { ...saved };
  const conflicts = [];
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    if (mine[key] === base[key]) continue;
    if (saved[key] !== base[key] && saved[key] !== mine[key]) conflicts.push(key);
    if (mine[key] === undefined) delete fields[key];
    else fields[key] = mine[key];
  }
  return { fields, conflicts };
}
