import { createPortal } from "react-dom";
import { dropdownPosition } from "../../lib/dropdownPosition";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

export interface AdminSelectOption<T extends string> {
  value: T;
  label: string;
}

interface AdminSelectProps<T extends string> {
  id: string;
  value: T;
  options: AdminSelectOption<T>[];
  ariaLabel: string;
  onChange: (value: T) => void;
  portal?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchLabel?: string;
}

export function AdminSelect<T extends string>({
  id,
  value,
  options,
  ariaLabel,
  onChange,
  portal = false,
  disabled = false,
  searchable = false,
  searchLabel = "Tìm tên bảng size",
}: AdminSelectProps<T>) {
  const [search, setSearch] = useState("");
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
  const filteredOptions = searchable && search.trim()
    ? options.filter((option) => normalize(option.label).includes(normalize(search.trim())))
    : options;
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<React.CSSProperties>({});
  function updatePosition() {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition(dropdownPosition(rect, window.innerHeight));
  }
  const [isOpen, setIsOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [activeIndex, setActiveIndex] = useState(selectedIndex);

  useEffect(() => {
    if (!isOpen) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node) && !listRef.current?.contains(event.target as Node)) setIsOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !portal) return;
    function reposition(event: Event) {
      if (event.target instanceof Node && listRef.current?.contains(event.target)) return;
      updatePosition();
    }
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [isOpen, portal]);

  function openSelect() {
    if (portal) updatePosition();
    setSearch("");
    setActiveIndex(selectedIndex);
    setIsOpen(true);
  }

  function chooseOption(index: number) {
    const option = filteredOptions[index];
    if (!option) return;
    onChange(option.value);
    setActiveIndex(index);
    setIsOpen(false);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        openSelect();
        return;
      }
      if (!filteredOptions.length) return;
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex(
        (index) => (index + direction + filteredOptions.length) % filteredOptions.length,
      );
      return;
    }

    if ((event.key === "Enter" || (event.key === " " && !(event.target instanceof HTMLInputElement))) && isOpen) {
      event.preventDefault();
      chooseOption(activeIndex);
    }
  }

  const listbox = (

        <div
          ref={listRef}
          style={portal ? { position: "fixed", ...position, right: "auto", zIndex: 1000, overflowY: "auto", fontFamily: "inherit" } : undefined}
          className="admin-custom-select-list"
        >
          {searchable && <div className="admin-select-search">
            <div className="admin-select-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" />
            </svg>
            <input autoFocus type="search" placeholder={searchLabel + "..."}
              aria-label={searchLabel} value={search}
              role="combobox" aria-expanded={true} aria-controls={`${id}-listbox`}
              aria-activedescendant={filteredOptions[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
              onChange={(event) => { setSearch(event.target.value); setActiveIndex(0); }} />
            </div>
          </div>}
          <div id={`${id}-listbox`} role="listbox" aria-label={ariaLabel}
            className={searchable ? "admin-select-search-results" : undefined}>
          {!filteredOptions.length && <p className="admin-select-no-results">Không tìm thấy kết quả.</p>}
          {filteredOptions.map((option, index) => (
            <button
              key={option.value}
              id={`${id}-option-${index}`}
              className={`admin-custom-select-option${option.value === value ? " admin-custom-select-option--selected" : ""}${index === activeIndex ? " admin-custom-select-option--active" : ""}`}
              type="button"
              role="option"
              aria-selected={option.value === value}
              tabIndex={-1}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => chooseOption(index)}
            >
              <span>{option.label}</span>
            </button>
          ))}
          </div>
        </div>

  );

  return (
    <div
      ref={rootRef}
      className={`admin-custom-select${isOpen ? " admin-custom-select--open" : ""}`}
      onKeyDown={handleKeyDown}
    >
      <button
        className="admin-custom-select-trigger"
        disabled={disabled}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-listbox`}
        onClick={() => (isOpen ? setIsOpen(false) : openSelect())}
      >
        <span>{options[selectedIndex].label}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m7 9.5 5 5 5-5" />
        </svg>
      </button>

      {isOpen && (portal ? createPortal(listbox, document.body) : listbox)}
    </div>
  );
}
