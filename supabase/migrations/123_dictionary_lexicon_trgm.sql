-- Толь бичгийн хайлтыг хурдасгах индексүүд (pg_trgm). Давтаж ажиллуулахад гэмгүй.
create extension if not exists pg_trgm;
create index if not exists idx_lexicon_english_trgm      on public.dictionary_lexicon using gin (english gin_trgm_ops);
create index if not exists idx_lexicon_meaning_mn_trgm   on public.dictionary_lexicon using gin (meaning_mn gin_trgm_ops);
create index if not exists idx_lexicon_simplified_trgm   on public.dictionary_lexicon using gin (simplified gin_trgm_ops);
create index if not exists idx_lexicon_pinyin_trgm       on public.dictionary_lexicon using gin (pinyin gin_trgm_ops);
create index if not exists idx_lexicon_pinyin_plain_trgm on public.dictionary_lexicon using gin (pinyin_plain gin_trgm_ops);
create index if not exists idx_lexicon_pinyin_num_trgm   on public.dictionary_lexicon using gin (pinyin_num gin_trgm_ops);
analyze public.dictionary_lexicon;
