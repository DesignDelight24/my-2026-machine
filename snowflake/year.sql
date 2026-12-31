-- Three questions about my year, asked in Snowflake on December 31, 2026.
-- Data: the text of my public class pages, read signed out. Plain SQL, no AI features, no card on the trial.

-- 1. Two tables. pages_to_csv.py writes both files; load them with "Upload local files" in Snowflake.
create database if not exists my_year;
create schema if not exists my_year.pages;
use schema my_year.pages;
create table if not exists classes (class_no int, title string, published date, url string, shared_page boolean); -- 130 rows
create table if not exists words (class_no int, word string, times int);                                          -- 156,811 rows

-- A page that holds two classes says nothing about either one, so it stays out.
create or replace view own_pages as
select class_no, title, published, date_trunc(month, published) as month
from classes
where not shared_page and year(published) = 2026;

-- 2. Which words belong to each month?
-- The share of the month's classes that use a word, minus its share in all the other months. The three furthest ahead win.
with per_month as (select month, count(*) as classes from own_pages group by month),
     used as (select p.month, w.word, count(*) as classes_with, sum(w.times) as times
              from words w join own_pages p using (class_no)
              where length(w.word) > 3
                and w.word not in ('january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december')
              group by p.month, w.word),
     totals as (select *, sum(classes_with) over (partition by word) as anywhere from used),
     everything as (select count(*) as pages from own_pages),
     ranked as (select t.month, t.word, m.classes,
                       row_number() over (partition by t.month
                                          order by t.classes_with / m.classes - (t.anywhere - t.classes_with) / (e.pages - m.classes) desc, t.times desc, t.word) as place
                from totals t join per_month m on m.month = t.month cross join everything e)
select month, classes, listagg(word, ', ') within group (order by place) as top_words
from ranked
where place <= 3
group by month, classes
order by month;

-- 3. Which two classes are twins?
-- Every page becomes a list of weighted words (rare words weigh more). Then every page meets every other one: 5,778 pairs.
with n as (select count(*) as pages from own_pages),
     spread as (select w.word, count(*) as on_pages from words w join own_pages p using (class_no) group by w.word having count(*) > 1),
     raw as (select w.class_no, w.word, (1 + ln(w.times)) * ln(n.pages / s.on_pages) as weight
             from words w join own_pages p using (class_no) join spread s on s.word = w.word cross join n
             where s.on_pages < n.pages),
     unit as (select class_no, word, weight / sqrt(sum(weight * weight) over (partition by class_no)) as weight from raw),
     pairs as (select a.class_no as class_a, b.class_no as class_b, sum(a.weight * b.weight) as alike
               from unit a join unit b on a.word = b.word and a.class_no < b.class_no
               group by a.class_no, b.class_no)
select class_a, class_b, round(alike, 3) as alike_3, ca.title as title_a, cb.title as title_b, count(*) over () as pairs_compared
from pairs join classes ca on ca.class_no = class_a join classes cb on cb.class_no = class_b
order by alike desc
limit 5;

-- 4. What was the longest run of weeks with a new class? All classes of 2026 count here, also those on shared pages.
with weeks as (select dateadd(week, row_number() over (order by null) - 1, '2025-12-29'::date) as week
               from table(generator(rowcount => 53))),
     filled as (select k.week, count(c.class_no) as classes
                from weeks k left join classes c
                  on dateadd(day, 1 - dayofweekiso(c.published), c.published) = k.week and year(c.published) = 2026
                group by k.week)
select * from filled
match_recognize (
  order by week
  measures first(week) as first_week, last(week) as last_week, count(*) as weeks, sum(classes) as classes
  one row per match
  pattern (busy+)
  define busy as classes > 0
)
order by weeks desc, first_week
limit 5;
