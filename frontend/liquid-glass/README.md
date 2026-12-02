# 이태리국시 운영표 Liquid Glass

공식 [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs/)의 커밋 `288d8fcf9eb53ad73dccf5593eaea914e9b6b156`을 `vendor/liquid-glass`에 원문 그대로 보관합니다. MIT 라이선스는 `vendor/LICENSE`와 브라우저 번들에 포함합니다.

- 업무 메뉴에는 원본 GlassLens를 붙입니다. 문안과 직원식 공급처는 GlassTabs를 사용합니다.
- 발주 검색은 GlassSearch로 품목명·분류·최근 발주순을 보여주고 선택한 품목의 수량 입력칸으로 이동합니다.
- 모바일 앱 메뉴와 마감 작업 모음은 각각 GlassMenu와 GlassButtonGroup을 사용합니다.
- 점심과 마감, 월말정산의 복사는 GlassActionButton이 기존 저장 및 복사 결과를 표시합니다.
- 직원식 내역 수정은 GlassAccordion, 월말 기간은 GlassSelect, 사진 행 조정과 이월 항목은 RangeSlider와 Checkbox를 사용합니다.
- 발주·임시 저장·사진 대화상자와 기존 카드·버튼에는 원본 GlassLayer를 붙입니다. 현재 대화상자의 스크롤 영역과 키보드 동작은 HTML이 담당합니다.

이 폴더에서 `npm ci` 후 `npm run build`를 실행하면 운영표의 인증된 경로에서 불러올 자산이 `.italyguksi/liquid-ui`에 생성됩니다. 빌드에서 Brotli 파일을 함께 만들고, 원본 렌더러를 지원하지 않는 브라우저에서는 공식 CSS 대체 화면을 사용합니다.
