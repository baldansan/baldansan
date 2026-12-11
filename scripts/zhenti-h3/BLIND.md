# Blind solve (independent answer check)
For each TID given: read `/home/claude/work/zh3/out/<TID>/blind.json` (HSK 3 exam questions WITHOUT answers; do NOT open extract.json, explain.json, ans files, or anything under src/ — that would defeat the check). Solve every question yourself, carefully:
- judge: answer "√" or "×" (is the ★ statement true according to the listening text?)
- choice / match / fill_word: answer the option key (letter). For match/fill_word groups (5 consecutive questions sharing the same options) each option is used exactly once within its group.
- complete: write the full correct sentence built from ALL the given tokens (with final 。 or ？).
- fill_char: the single missing character.
Write `/home/claude/work/zh3/out/<TID>/solved.json` as {"11":"×","12":"√",…,"80":"字"} covering every q_no in blind.json. Also add key "_doubt": {"q_no":"short reason"} for questions where the text is ambiguous, seems to contain a transcription error, or two answers fit.
Final reply: one line per TID with the number solved. Nothing else.
