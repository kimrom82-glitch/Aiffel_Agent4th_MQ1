-- 001_create_rescue_animals.sql
-- 공공데이터 구조동물(보호중) 목록을 저장하는 테이블 (TECH_SPEC 5.1)
-- 개인정보(보호소 대표자·담당자 이름 등) 컬럼은 두지 않는다.

create table if not exists public.rescue_animals (
  desertion_no  text        primary key,              -- 유기번호 (upsert 기준)
  image_url     text        not null,                 -- https 로 변환된 사진 주소
  description   text        not null,                 -- 카드용 짧은 설명
  kind          text,                                 -- 예: "개 / 믹스견"
  age           text,                                 -- 원문 (예: "2024(년생)")
  sex           text,                                 -- 수컷/암컷/미상
  neuter        text,                                 -- Y/N/U
  special_mark  text,                                 -- 특징
  shelter_name  text        not null,                 -- 보호소 이름
  shelter_tel   text        not null,                 -- 보호소 전화
  shelter_addr  text,                                 -- 보호소 주소 (trim)
  process_state text,                                 -- 예: "보호중"
  notice_date   date,                                 -- 공고 시작일 (정렬 기준)
  synced_at     timestamptz not null default now()    -- 마지막 동기화 시각
);

create index if not exists rescue_animals_notice_date_idx
  on public.rescue_animals (notice_date desc);
