-- 121: Хуучин HSK тестийн эх өгөгдлийн алдааны засвар (2026-12-02, Тэмээ багшийн тайлбар бичих явцад олдсон).
-- Supabase SQL Editor-т нэг удаа ажиллуулна. Дахин ажиллуулахад аюулгүй (юу ч өөрчлөхгүй).

-- 1) H41335 #86: өгөгдсөн үг «她», зөв хариунд «他» гэж орсон байсан.
update public.mock_test_questions
set correct_answer = '她是一位很有名的儿童作家。'
where test_id = 'H41335' and q_no = 86 and correct_answer = '他是一位很有名的儿童作家。';

-- 2) H41331 #76: «原谅你» → «原谅我» (эхийн үсгийн алдаа), тайлбар дахь «үсгийн алдаа бий» гэсэн өгүүлбэрийг хасна.
update public.mock_test_questions
set stem = replace(stem, '我猜她肯定会原谅你的', '我猜她肯定会原谅我的'),
    tutor_note = replace(tutor_note::text, ' Бичвэрт нэг үсгийн алдаа (原谅你) байгаа ч утгад нөлөөлөхгүй.', '')::jsonb
where test_id = 'H41331' and q_no = 76;

-- 3) H61002 #59: A сонголтын «增近» → «增进» (хэвлэлийн алдаа; зөв хариу D хэвээр).
update public.mock_test_questions
set options = replace(options::text, '关爱能增近两个人的感情', '关爱能增进两个人的感情')::jsonb,
    tutor_note = replace(
      tutor_note::text,
      ' A: 增近 нь PDF-ийн эх хэвээр бөгөөд хэвлэлийн алдаа байж болох ч (зөв нь 增进) асуултын гол алдаа D дээр.',
      ''
    )::jsonb
where test_id = 'H61002' and q_no = 59;

-- 4) Сонсголын 1-р хэсгийн сүүлийн асуултад дараагийн хэсгийн зарлал наалдсан байсныг цэвэрлэнэ
--    (H51002 #20, H51553B #20, H51553D #20: «…第二部分第21到45题，请选出正确答案。现在开始第21题：»).
update public.mock_test_questions
set stem = regexp_replace(stem, '第[一二三四]部分第\d+到\d+题，请选出正确答案。现在开始第\d+题：\s*', '', 'g'),
    audio_transcript = regexp_replace(audio_transcript, '第[一二三四]部分第\d+到\d+题，请选出正确答案。现在开始第\d+题：\s*', '', 'g'),
    tutor_note = case
      when tutor_note is null then null
      else regexp_replace(tutor_note::text, '第[一二三四]部分第\d+到\d+题，请选出正确答案。现在开始第\d+题：\s*', '', 'g')::jsonb
    end
where stem ~ '第[一二三四]部分第\d+到\d+题，请选出正确答案'
   or audio_transcript ~ '第[一二三四]部分第\d+到\d+题，请选出正确答案';
