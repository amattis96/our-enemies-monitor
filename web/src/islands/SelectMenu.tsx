import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

/**
 * Single-choice list that replaces the native select: same look in every
 * browser, with a search box when the list is long (WAI-ARIA listbox with
 * `aria-activedescendant`; the focus stays on the search box or on the list).
 */
export type SelectOption = { value: string; label: string };

type Props = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  sprite: string;
  searchLabel: string;
  emptyLabel: string;
};

/** Below this many options a search box only adds a step. */
export const SEARCH_FROM = 7;

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Options whose label contains every word typed, ignoring case and accents. */
export function filterOptions(options: SelectOption[], query: string): SelectOption[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return options.filter(({ label }) => words.every((word) => fold(label).includes(word)));
}

export function SelectMenu(props: Props) {
  const { label, value, options, onChange, sprite, searchLabel, emptyLabel } = props;
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const searchable = options.length >= SEARCH_FROM;
  const shown = searchable ? filterOptions(options, query) : options;
  const current = options.find((option) => option.value === value) ?? options[0];
  const optionId = (index: number) => `${id}-o${index}`;

  useEffect(() => {
    if (!open) return;
    // On touch screens the keyboard would cover the list: wait for a tap.
    const typing = searchable && window.matchMedia("(hover: hover)").matches;
    (typing ? search.current : list.current)?.focus({ preventScroll: true });
    root.current?.querySelector(".select-panel")?.scrollIntoView({ block: "nearest" });
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, searchable]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = () => {
    setQuery("");
    setActive(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const choose = (option: SelectOption | undefined) => {
    if (!option) return;
    onChange(option.value);
    close();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const inSearch = event.target === search.current;
    const last = shown.length - 1;
    const move = (index: number) => setActive(Math.min(Math.max(index, 0), Math.max(last, 0)));
    if (event.key === "ArrowDown") move(active + 1);
    else if (event.key === "ArrowUp") move(active - 1);
    else if (event.key === "Home" && !inSearch) move(0);
    else if (event.key === "End" && !inSearch) move(last);
    else if (event.key === "Enter" || (event.key === " " && !inSearch)) choose(shown[active]);
    else if (event.key === "Escape") close();
    else if (event.key === "Tab") {
      setOpen(false);
      return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const activeId = shown[active] ? optionId(active) : undefined;

  return (
    <div className="select-menu" ref={root}>
      <button
        type="button"
        className="select-trigger"
        ref={trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? ""}`}
        onClick={() => (open ? close() : show())}
        onKeyDown={(event) => {
          if (open || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
          event.preventDefault();
          show();
        }}
      >
        <span className="select-value">{current?.label}</span>
        <svg className="icon select-chevron" aria-hidden="true">
          <use href={`${sprite}#ui-chevron-down`} />
        </svg>
      </button>
      {open && (
        // biome-ignore lint/a11y/noStaticElementInteractions: keys bubble from the search box and the list
        <div className="select-panel" onKeyDown={onKeyDown}>
          {searchable && (
            <input
              ref={search}
              type="search"
              className="select-search"
              role="combobox"
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={activeId}
              aria-label={searchLabel}
              placeholder={searchLabel}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
            />
          )}
          <div
            ref={list}
            id={`${id}-list`}
            className="select-list"
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={activeId}
          >
            {shown.map((option, index) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the listbox handles the keys
              <div
                key={option.value}
                id={optionId(index)}
                className="select-option"
                role="option"
                tabIndex={-1}
                aria-selected={option.value === value}
                data-active={index === active || undefined}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(option)}
              >
                {option.label}
              </div>
            ))}
          </div>
          <p className="select-empty meta" role="status">
            {shown.length === 0 ? emptyLabel : ""}
          </p>
        </div>
      )}
    </div>
  );
}
