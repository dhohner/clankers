# Jira structure

Copy the selected template's panel classes, inline styles, colors, labels, and section order exactly, unless the user requests another format.

- `jePanel_info` holds only the acceptance criteria header.
- Each named scenario gets its own `jePanel_dashed` panel after it.
- `jePanel_idea` holds only the notes header.
- The notes follow that panel as a sibling `<ul>` with one `<li>` per included entry.
- Several points in one entry become a nested `<ul>`; a single point stays inline.
- The `And` or `Und` step is optional and may repeat.
- In German tickets, write umlauts and sharp s as HTML entities everywhere except the Markdown title.
