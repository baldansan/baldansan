-- TOPIK (солонгос) загвар шалгалт: mock_tests-д хэлний багана.
-- 'zh' = HSK (анхдагч), 'ko' = TOPIK. Тестийн id: K1xxxx = TOPIK I, K2xxxx = TOPIK II (xxxx = шалгалтын дугаар).
alter table public.mock_tests
  add column if not exists language text not null default 'zh'
  check (language in ('zh', 'ko'));
create index if not exists mock_tests_language_idx on public.mock_tests (language);
