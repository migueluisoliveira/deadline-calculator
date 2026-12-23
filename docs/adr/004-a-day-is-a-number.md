# 4. A calendar day is a whole number

A deadline is a day, not a moment. JavaScript's `Date` is a moment, and on a computer set to the Azores it can show the day before the one that was typed.

So a day is the number of days since 1 January 1970, worked out with whole numbers. `Date` isn't used in `src/`. The tests use it, in UTC, as a second opinion, and CI runs them in three time zones.

**The price:** about a hundred lines of calendar code that a library would have.
