# The part Snowflake does

"Ask the year" has eight questions. Five are counted in the browser from the class dates and titles. The last three need the text of the class pages, 943,792 words, so [Snowflake](https://www.snowflake.com/) answers them.

1. `python pages_to_csv.py` reads my public class pages and writes `classes.csv` and `words.csv` (how often each word stands on each page).
2. Load both files into Snowflake, then run [`year.sql`](year.sql).
3. The answers stand in [`results.json`](results.json). The build puts that file into the page, so the page never talks to the database and holds no key.

**What the database does that a script in the page should not:** it compares 108 pages with each other word by word (5,778 pairs), ranks every word of every month against all the other months with window functions, and finds runs of weeks with `match_recognize`.

**How I checked it:** the same three questions were worked out a second time on my PC, with SQLite and Python. The answers agreed.

**Limits:** the pages are read as they stood on December 31, 2026. I have changed some of them since their first day, so a month's words are not always the words of that month. Ten pages hold two classes each. They stay out of the word questions, and that is why March has no words.
