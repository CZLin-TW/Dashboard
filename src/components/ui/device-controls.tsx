"use client";

// 表單用的小元件（開關、加減、分段、下拉），尺寸與配色一致；外層負責排版。

/** Field label（小字、mute 色、輕微字距）。 */
export const FIELD_LABEL = "text-xs font-medium text-mute";

/** ON 綠、OFF 中性灰；紅色保留給失敗。整組高 38px，與下拉選單對齊。 */
export function Toggle2({
  value,
  onChange,
  disabled,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const onCls = disabled
    ? value ? "bg-faint text-white" : "text-faint"
    : value ? "bg-fresh text-white shadow-sm" : "text-mute";
  const offCls = disabled
    ? !value ? "bg-faint text-white" : "text-faint"
    : !value ? "bg-mute text-white shadow-sm" : "text-mute";
  return (
    <div className="inline-flex items-center gap-0.5 rounded-full bg-elevated p-[3px]">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(true)}
        aria-pressed={value}
        className={`inline-flex h-8 w-9 items-center justify-center rounded-full p-0 text-[13px] font-medium transition-colors disabled:cursor-not-allowed ${onCls}`}
      >
        ON
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(false)}
        aria-pressed={!value}
        className={`inline-flex h-8 w-9 items-center justify-center rounded-full p-0 text-[13px] font-medium transition-colors disabled:cursor-not-allowed ${offCls}`}
      >
        OFF
      </button>
    </div>
  );
}

/** 圓形 +/− stepper，中央顯示大字數值。
 *  給了 onChange 時，中央數值變成可直接打字的輸入框（+/− 按鈕仍在）；
 *  沒給就維持唯讀顯示（冷氣溫度等既有用途不受影響）。 */
export function Stepper({
  value,
  onMinus,
  onPlus,
  onChange,
  unit = "°C",
  disabled,
  min,
  max,
}: {
  value: number;
  onMinus: () => void;
  onPlus: () => void;
  onChange?: (value: number) => void;
  unit?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-surface p-[3px]">
      <button
        type="button"
        onClick={onMinus}
        disabled={disabled || (min !== undefined && value <= min)}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-xl text-soft transition-colors hover:bg-elevated disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-surface"
        aria-label="減少"
      >
        −
      </button>
      {onChange ? (
        <span className="num inline-flex min-w-[64px] items-baseline justify-center text-[22px] font-bold tracking-[-0.02em]">
          <input
            type="number"
            inputMode="numeric"
            value={value}
            min={min}
            max={max}
            disabled={disabled}
            onChange={(e) => {
              const n = parseInt(e.target.value, 10);
              if (!Number.isNaN(n)) onChange(n);
            }}
            className="w-[48px] bg-transparent text-center text-[22px] font-bold tracking-[-0.02em] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-label="數值"
          />
          <span className="text-[13px] font-semibold text-mute">{unit}</span>
        </span>
      ) : (
        <span className="num min-w-[60px] text-center text-[28px] font-semibold leading-8 tracking-[-0.04em]">
          {value}
          <span className="ml-[2px] text-[13px] font-semibold text-mute">{unit}</span>
        </span>
      )}
      <button
        type="button"
        onClick={onPlus}
        disabled={disabled || (max !== undefined && value >= max)}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-xl text-soft transition-colors hover:bg-elevated disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-surface"
        aria-label="增加"
      >
        +
      </button>
    </div>
  );
}

/** Segment pill 群組（多選一）。active=cool 藍底白字。
 *  支援 pendingValue（amber 閃爍）、failedValue（warm 閃爍），
 *  讓除濕機那種非同步等待回饋的場景可以重用。 */
export function Segment<T extends string | number>({
  options,
  value,
  onSelect,
  pendingValue,
  failedValue,
  disabled,
  format,
}: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onSelect: (v: T) => void;
  pendingValue?: T;
  failedValue?: T;
  disabled?: boolean;
  format?: (v: T) => string;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-0.5 rounded-[20px] bg-elevated p-[3px]">
      {options.map((opt) => {
        const isActive = opt.value === value;
        const isPending = pendingValue !== undefined && opt.value === pendingValue;
        const isFailed = failedValue !== undefined && opt.value === failedValue;
        // pending / failed 視覺優先；disabled 時亮色 cool 改 faint 灰，inactive 也改 faint
        const cls = isFailed
          ? "bg-warm text-white animate-pulse"
          : isPending
          ? "bg-amber text-white animate-pulse"
          : disabled && isActive
          ? "bg-faint text-white"
          : disabled
          ? "text-faint"
          : isActive
          ? "bg-cool text-white shadow-sm"
          : "text-soft hover:text-foreground";
        return (
          <button
            key={String(opt.value)}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(opt.value)}
            aria-pressed={isActive}
            className={`inline-flex min-h-8 items-center justify-center rounded-full px-2.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed ${cls}`}
          >
            {format ? format(opt.value) : opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** field 區塊：label 在上、控制元件在下。 */
export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className={FIELD_LABEL}>{label}</span>
      <div>{children}</div>
    </div>
  );
}

/** 原生 select 包一層樣式，視覺與 Segment / Toggle2 對齊（同樣的 line / elevated 色、圓角、字級）。
 *  寬度由外層 className 控制：預設 inline 自適應，傳 "w-full" 就會撐滿父容器。 */
export function Dropdown<T extends string | number>({
  options,
  value,
  onSelect,
  disabled,
  placeholder = "請選擇",
  ariaLabel,
  className = "",
}: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onSelect: (v: T) => void;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  // 用 String() 在原生 select 上 round-trip — 還原時用 options 找回原型別
  const selectedStr = value !== undefined && value !== null ? String(value) : "";
  return (
    <select
      aria-label={ariaLabel}
      value={selectedStr}
      onChange={(e) => {
        const opt = options.find((o) => String(o.value) === e.target.value);
        if (opt) onSelect(opt.value);
      }}
      disabled={disabled}
      className={`device-select field-select block max-w-full rounded-full border border-line/70 bg-elevated font-medium text-soft transition-colors hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {selectedStr === "" && (
        <option value="" disabled>{placeholder}</option>
      )}
      {options.map((opt) => (
        <option key={String(opt.value)} value={String(opt.value)}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
