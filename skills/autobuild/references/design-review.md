# Design review

Stage 4 step 2 of SKILL.md. Run it after the code steps, and only the steps
whose trigger applies. If impeccable is missing, the Stage 0 table says what
to skip.

1. **UI** (if touched): `impeccable:impeccable` with `audit <target>` for
   accessibility, performance and responsiveness, then `critique <target>`,
   fix, then `polish <target>`. A page built with taste-skill is reviewed by
   its own checker and finish gate instead of `critique`.
2. **Motion** (if touched): `impeccable:impeccable` with
   `optimize <target>` when something drops frames, and `quieter <target>`
   when a review says there is too much motion. Do not review motion again:
   step 1's `audit` and Stage 3's `animate` cover it.
3. **Theme** (if color, type or tokens changed): `impeccable:impeccable` with
   `colorize` or `typeset` on the affected target.
4. **Worst-case data** (large, data-driven UI): `impeccable:impeccable` with
   `harden <target>`.

"Apply defects, suggest taste" in SKILL.md governs every finding here.
