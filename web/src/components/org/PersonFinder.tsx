import { useId, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import { Search } from "lucide-react";
import type { OrgNode } from "../../lib/types";
import { Avatar, Input, cx } from "../ui";

const MAX_RESULTS = 7;

/** Type a name, job title or department, then jump to that person. */
export default function PersonFinder({
  people,
  onPick,
  className,
}: {
  people: OrgNode[];
  onPick: (person: OrgNode) => void;
  className?: string;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return people
      .filter((p) => {
        const haystack =
          `${p.first_name} ${p.last_name} ${p.title} ${p.department_name ?? ""}`.toLowerCase();
        return words.every((word) => haystack.includes(word));
      })
      .slice(0, MAX_RESULTS);
  }, [people, text]);

  const showing = open && text.trim() !== "";

  function pick(person: OrgNode) {
    setText("");
    setOpen(false);
    onPick(person);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      setText("");
      setOpen(false);
    } else if (e.key === "Enter" && matches[active]) {
      pick(matches[active]);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && matches.length > 0) {
      e.preventDefault();
      const offset = e.key === "ArrowDown" ? 1 : matches.length - 1;
      setOpen(true);
      setActive((active + offset) % matches.length);
    }
  }

  return (
    <div className={cx("relative", className)}>
      <Search
        size={17}
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
      />
      <Input
        role="combobox"
        aria-label="Find a person"
        aria-expanded={showing}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showing && matches[active] ? `${id}-${active}` : undefined}
        placeholder="Find a person"
        autoComplete="off"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="pl-10"
      />
      {showing && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 animate-pop-in overflow-hidden rounded-panel bg-surface-3 p-1.5 shadow-pop sm:min-w-[20rem]">
          <ul id={`${id}-list`} role="listbox" aria-label="People">
            {matches.map((p, i) => (
              <li
                key={p.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                // Keeps focus in the field, so picking doesn't fire its blur first.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(p)}
                className={cx(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-control px-2.5 py-1.5",
                  i === active && "bg-surface"
                )}
              >
                <Avatar first={p.first_name} last={p.last_name} department={p.department_name} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate font-medium leading-snug">
                    {p.first_name} {p.last_name}
                  </span>
                  <span className="block truncate text-sm leading-snug text-muted">{p.title}</span>
                </span>
              </li>
            ))}
          </ul>
          {matches.length === 0 && (
            <p role="status" className="px-3 py-2.5 text-fg-soft">
              Nobody matches “{text.trim()}”. Check the spelling, or try a job title.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
