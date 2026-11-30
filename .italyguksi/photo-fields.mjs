import { monthlyMenu, monthlySalesFields } from './monthly-model.mjs';

const closingFields = [
  ['lunchSales', '런치 매출'], ['lunchTables', '런치 테이블 수'], ['lunchGuests', '런치 고객 수'],
  ['dinnerSales', '디너 매출'], ['dinnerTables', '디너 테이블 수'], ['dinnerGuests', '디너 고객 수'],
  ['yesterdaySales', '어제매출 (어제까지의 누적매출)'], ['todaySales', '오늘 순매출'],
  ['todayTables', '하루 전체 테이블 수'], ['todayGuests', '하루 전체 고객 수'],
  ['accumulated', '누적 매출'], ['gross', '총매출액'], ['net', '순매출액'], ['card', '카드매출'],
  ['cash', '현금매출 합계'], ['easyPay', '간편결제'],
  ['cashPhysical', '현금매출 상세 · 실물'], ['cashTransfer', '현금매출 상세 · 계좌이체'],
  ['cashReceipt', '현금매출 상세 · 현금영수증'], ['cashOther', '현금매출 상세 · 일반현금'],
  ['discount', '할인합계'], ['draw', '할인 · 뽑기'], ['prepaid', '할인 · 선결제 할인'],
  ['service', '할인 · 서비스'], ['otherDiscount', '할인 · 기타'],
  ['visitTeams', '방문팀수'], ['visitGuests', '방문인원수'],
  ['chinaTeams', '중국손님 팀수'], ['chinaGuests', '중국손님 인원수'],
  ['japanTeams', '일본손님 팀수'], ['japanGuests', '일본손님 인원수'],
  ['westTeams', '서양손님 팀수'], ['westGuests', '서양손님 인원수'],
  ['reviewTeams', '체험단팀 팀수'], ['reviewGuests', '체험단팀 인원수'],
  ['complaints', '컴플레인', 'text'], ['soldOut', '품절메뉴', 'text'], ['broken', '깨진기물', 'text'],
  ['notes', '특이사항', 'text'], ['staff', '직원 근무일지', 'text'], ['crew', '스탭 근무일지', 'text'],
];

const monthlyFields = [...monthlySalesFields, ...monthlyMenu.flatMap(([, items]) => items)];

export const photoFields = { closing: closingFields, monthly: monthlyFields, lunch: closingFields.slice(0, 3) };
export const photoMoney = monthlySalesFields.map(([key]) => key);

export function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

export function emptyPhotoFields(mode, values) {
  return values ? photoFields[mode].filter(([key]) => (mode !== 'closing' || key !== 'net') && isBlank(values[key])) : [];
}

export function photoValue(value, type) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (type === 'text') return trimmed && trimmed.length <= 2000 ? trimmed : null;
  const number = trimmed.normalize('NFKC');
  if (!/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})$/.test(number)) return null;
  return number.replaceAll(',', '');
}
