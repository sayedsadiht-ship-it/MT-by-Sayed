import { useState } from 'react';
import { Delete, X } from 'lucide-react';

interface CalculatorModalProps {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
}

type CalcOp = '+' | '-' | '*' | '/';

const OP_SYM: Record<CalcOp, string> = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷',
};

function formatCalcNum(val: number): string | null {
  if (!Number.isFinite(val)) return null;
  if (Object.is(val, -0)) val = 0;
  const abs = Math.abs(val);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-8)) {
    return val.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return String(Number(val.toPrecision(10)));
}

function applyCalcOp(a: number, b: number, op: CalcOp): number {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      return b === 0 ? NaN : a / b;
  }
}

export function CalculatorModal({ open, darkMode, onClose }: CalculatorModalProps) {
  const [display, setDisplay] = useState('0');
  const [prev, setPrev] = useState<number | null>(null);
  const [op, setOp] = useState<CalcOp | null>(null);
  const [waitNext, setWaitNext] = useState(false);
  const [lastOp, setLastOp] = useState<CalcOp | null>(null);
  const [lastOperand, setLastOperand] = useState<number | null>(null);
  const [exprOverride, setExprOverride] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  if (!open) return null;

  function clearAll() {
    setDisplay('0');
    setPrev(null);
    setOp(null);
    setWaitNext(false);
    setLastOp(null);
    setLastOperand(null);
    setExprOverride(null);
    setIsError(false);
  }

  function inputDigit(d: string) {
    setExprOverride(null);
    if (isError) {
      setDisplay(d);
      setPrev(null);
      setOp(null);
      setWaitNext(false);
      setLastOp(null);
      setLastOperand(null);
      setIsError(false);
      return;
    }
    if (waitNext) {
      setDisplay(d);
      setWaitNext(false);
    } else if (display === '0') {
      setDisplay(d);
    } else if (display.replace(/[-.]/g, '').length < 12) {
      setDisplay(display + d);
    }
  }

  function inputDot() {
    setExprOverride(null);
    if (isError) {
      setDisplay('0.');
      setPrev(null);
      setOp(null);
      setWaitNext(false);
      setIsError(false);
      return;
    }
    if (waitNext) {
      setDisplay('0.');
      setWaitNext(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay(display + '.');
    }
  }

  function backspace() {
    if (isError) {
      clearAll();
      return;
    }
    if (waitNext) return;
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0');
    } else {
      setDisplay(display.slice(0, -1));
    }
  }

  function selectOp(nextOp: CalcOp) {
    if (isError) return;
    setExprOverride(null);
    const current = Number(display);
    if (prev === null) {
      setPrev(current);
    } else if (op && !waitNext) {
      const formatted = formatCalcNum(applyCalcOp(prev, current, op));
      if (formatted === null) {
        setDisplay("Can't divide by 0");
        setPrev(null);
        setOp(null);
        setWaitNext(true);
        setIsError(true);
        return;
      }
      setPrev(Number(formatted));
      setDisplay(formatted);
    }
    setOp(nextOp);
    setWaitNext(true);
    setLastOp(null);
    setLastOperand(null);
  }

  function computeEquals() {
    if (isError) return;
    const current = Number(display);
    if (op && prev !== null) {
      const right = waitNext ? prev : current;
      const formatted = formatCalcNum(applyCalcOp(prev, right, op));
      if (formatted === null) {
        setDisplay("Can't divide by 0");
        setPrev(null);
        setOp(null);
        setWaitNext(true);
        setExprOverride(null);
        setIsError(true);
        return;
      }
      setExprOverride(
        `${formatCalcNum(prev) || prev} ${OP_SYM[op]} ${formatCalcNum(right) || right} =`
      );
      setLastOp(op);
      setLastOperand(right);
      setDisplay(formatted);
      setPrev(null);
      setOp(null);
      setWaitNext(true);
      return;
    }
    if (lastOp && lastOperand !== null) {
      const formatted = formatCalcNum(applyCalcOp(current, lastOperand, lastOp));
      if (formatted === null) {
        setDisplay("Can't divide by 0");
        setExprOverride(null);
        setIsError(true);
        return;
      }
      setExprOverride(
        `${formatCalcNum(current) || current} ${OP_SYM[lastOp]} ${formatCalcNum(lastOperand) || lastOperand} =`
      );
      setDisplay(formatted);
      setWaitNext(true);
    }
  }

  const exprText =
    exprOverride ??
    (isError
      ? ''
      : prev !== null && op
        ? `${formatCalcNum(prev) || prev} ${OP_SYM[op]}${waitNext ? '' : ` ${display}`}`
        : '');

  const cardCls = darkMode
    ? 'border-[#23352e] bg-[#131f1b] text-[#edf5f1]'
    : 'border-[#d7e6e0] bg-white text-[#13251f]';
  const displayCls = darkMode
    ? 'border-[#263a33] bg-[#0d1714]'
    : 'border-[#d2e3dc] bg-[#f1f7f5]';
  const numCls = darkMode
    ? 'border-[#263a33] bg-[#192823] text-[#edf5f1] hover:bg-[#22352f]'
    : 'border-[#d8e7e1] bg-[#f4f9f7] text-[#13251f] hover:bg-[#e5f1ed]';
  const altCls = darkMode
    ? 'border-[#22332d] bg-[#101a16] text-[#a9c2b8] hover:bg-[#182621]'
    : 'border-[#d8e7e1] bg-white text-[#556d63] hover:bg-[#edf5f2]';
  const opBaseCls = darkMode
    ? 'border-[#1f4e45] bg-[#12332d] text-[#5eead4] hover:bg-[#1a473f]'
    : 'border-[#b8dfd6] bg-[#e6f4f1] text-[#0f6b56] hover:bg-[#d5ece7]';
  const opActiveCls = 'border-[#14b8a6] bg-[#0d9488] text-white';
  const closeBtnCls = darkMode
    ? 'border-[#293d35] bg-[#162620] text-[#d8efe5] hover:bg-[#1f342c]'
    : 'border-[#d2e3dc] bg-white text-[#135142] hover:bg-[#e9f4f0]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calculator"
      className="absolute inset-0 z-30 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close calculator"
        onClick={onClose}
        className={`mt-backdrop-in absolute inset-0 ${
          darkMode ? 'bg-black/65 backdrop-blur-[2px]' : 'bg-[#0e1f19]/45 backdrop-blur-[2px]'
        }`}
      />
      <div
        className={`mt-modal-in relative z-10 w-full max-w-[272px] rounded-[20px] border p-3.5 shadow-[0_22px_48px_-12px_rgba(0,0,0,0.5)] ${cardCls}`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-bold">Calculator</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calculator"
            className={`flex h-7 w-7 items-center justify-center rounded-[8px] border ${closeBtnCls}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={`mt-2.5 rounded-[14px] border px-3 py-2.5 text-right ${displayCls}`} aria-live="polite">
          <div className={`min-h-[16px] truncate text-[11.5px] tabular-nums ${darkMode ? 'text-[#8da89d]' : 'text-[#556d63]'}`}>
            {exprText}
          </div>
          <div className="mt-0.5 truncate text-[26px] font-bold leading-tight tabular-nums">
            {display}
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={clearAll}
            className={`col-span-2 flex h-11 items-center justify-center rounded-[12px] border text-[14px] font-bold transition-transform active:scale-95 ${altCls}`}
          >
            C
          </button>
          <button
            type="button"
            aria-label="Backspace"
            onClick={backspace}
            className={`flex h-11 items-center justify-center rounded-[12px] border transition-transform active:scale-95 ${altCls}`}
          >
            <Delete className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Divide"
            onClick={() => selectOp('/')}
            className={`flex h-11 items-center justify-center rounded-[12px] border text-[20px] font-bold transition-transform active:scale-95 ${
              op === '/' && waitNext ? opActiveCls : opBaseCls
            }`}
          >
            ÷
          </button>

          {['7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => inputDigit(d)}
              className={`flex h-11 items-center justify-center rounded-[12px] border text-[17px] font-semibold tabular-nums transition-transform active:scale-95 ${numCls}`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            aria-label="Multiply"
            onClick={() => selectOp('*')}
            className={`flex h-11 items-center justify-center rounded-[12px] border text-[20px] font-bold transition-transform active:scale-95 ${
              op === '*' && waitNext ? opActiveCls : opBaseCls
            }`}
          >
            ×
          </button>

          {['4', '5', '6'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => inputDigit(d)}
              className={`flex h-11 items-center justify-center rounded-[12px] border text-[17px] font-semibold tabular-nums transition-transform active:scale-95 ${numCls}`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            aria-label="Subtract"
            onClick={() => selectOp('-')}
            className={`flex h-11 items-center justify-center rounded-[12px] border text-[20px] font-bold transition-transform active:scale-95 ${
              op === '-' && waitNext ? opActiveCls : opBaseCls
            }`}
          >
            −
          </button>

          {['1', '2', '3'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => inputDigit(d)}
              className={`flex h-11 items-center justify-center rounded-[12px] border text-[17px] font-semibold tabular-nums transition-transform active:scale-95 ${numCls}`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            aria-label="Add"
            onClick={() => selectOp('+')}
            className={`flex h-11 items-center justify-center rounded-[12px] border text-[20px] font-bold transition-transform active:scale-95 ${
              op === '+' && waitNext ? opActiveCls : opBaseCls
            }`}
          >
            +
          </button>

          <button
            type="button"
            onClick={() => inputDigit('0')}
            className={`col-span-2 flex h-11 items-center justify-center rounded-[12px] border text-[17px] font-semibold tabular-nums transition-transform active:scale-95 ${numCls}`}
          >
            0
          </button>
          <button
            type="button"
            onClick={inputDot}
            className={`flex h-11 items-center justify-center rounded-[12px] border text-[19px] font-bold transition-transform active:scale-95 ${numCls}`}
          >
            .
          </button>
          <button
            type="button"
            aria-label="Equals"
            onClick={computeEquals}
            className="flex h-11 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-[20px] font-bold text-white transition-transform active:scale-95"
          >
            =
          </button>
        </div>
      </div>
    </div>
  );
}
